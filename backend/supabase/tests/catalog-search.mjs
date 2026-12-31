import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Base jetable en mémoire : aucune connexion au projet Supabase existant.
const db = new PGlite();
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table public.products (
      id text primary key, name text not null, description text not null,
      category text not null, brand text, price numeric(12,3) not null,
      original_price numeric(12,3), variations jsonb not null default '[]',
      count_in_stock integer not null default 0, is_demo boolean not null default false,
      images jsonb not null default '[]', created_at timestamptz not null default now()
    );
    grant select on public.products to service_role;
    insert into public.products(id, name, description, category, price, count_in_stock, created_at)
    select 'demo-exemple-' || n, lpad(n::text, 4, '0') || ' Exemple catalogue',
           'Article fictif', 'exemple-categorie', 10, 2,
           '2026-01-01'::timestamptz + (n || ' seconds')::interval
    from generate_series(1, 1005) n;
    insert into public.products(id, name, description, category, brand, price, original_price, variations, count_in_stock, is_demo) values
      ('demo-exemple-formats', 'Exemple formats', 'Article fictif', 'exemple-special', null, 9, null,
       '[{"_id":"format-exemple-1","weight":"Grand","price":null,"originalPrice":11,"countInStock":0},{"price":0,"originalPrice":4,"countInStock":2}]', 0, false),
      ('demo-exemple-simple', 'Exemple simple', 'Article fictif 100% exemple', 'exemple-special', 'Marque exemple', 5, null, '[]', 1, false),
      ('demo-exemple-identifiants', 'Exemple identifiants invalides', 'Article fictif', 'exemple-special', null, 2, null,
       '[{"_id":"format-duplique","price":2,"countInStock":1},{"_id":"format-duplique","price":3,"countInStock":1}]', 0, false),
      ('demo-exemple-prix', 'Exemple prix inconnu', 'Article fictif', 'exemple-special', null, 4, null,
       '[{"_id":"format-prix-exemple","price":"invalide","originalPrice":9,"countInStock":2}]', 0, false),
      ('demo-exemple-masque', 'Exemple masqué', 'Ne jamais afficher', 'exemple-special', null, 1, null, '[]', 9, true);
  `);
  const migration = await readFile(new URL('../migrations/202612300004_catalog_search.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  await db.exec(migration); // réinstallation sans toucher aux données

  const query = async ({ search = null, categories = null, inStock = false, discounted = false,
    maxPrice = null, sort = 'default', page = 1, limit = 20 } = {}) => {
    const result = await db.query(`select public.catalog_products_v1(
      $1::text, $2::text[], $3::boolean, $4::boolean, $5::numeric, $6::text, $7::integer, $8::integer
    ) as result`, [search, categories, inStock, discounted, maxPrice, sort, page, limit]);
    return result.rows[0].result;
  };

  const first = await query();
  assert.equal(first.total, 1009);
  assert.equal(first.products.length, 20);
  assert.equal(first.max_price, 10);
  assert.ok(first.products.every((product) => product.is_demo === false));

  const lastBulkPage = await query({ categories: ['exemple-categorie'], sort: 'name', page: 51 });
  assert.equal(lastBulkPage.total, 1005);
  assert.deepEqual(lastBulkPage.products.map((product) => product.id),
    [1001, 1002, 1003, 1004, 1005].map((n) => `demo-exemple-${n}`));
  const uniqueAfterThousand = await query({ search: '1004 Exemple catalogue' });
  assert.equal(uniqueAfterThousand.total, 1);
  assert.equal(uniqueAfterThousand.products[0].id, 'demo-exemple-1004');

  const asc = await query({ categories: ['exemple-special'], sort: 'price-asc' });
  assert.deepEqual(asc.products.map((product) => product.id), [
    'demo-exemple-formats', 'demo-exemple-simple', 'demo-exemple-identifiants', 'demo-exemple-prix',
  ]);
  assert.equal(asc.max_price, 9); // prix NULL repris du produit, zéro conservé
  const desc = await query({ categories: ['exemple-special'], sort: 'price-desc' });
  assert.deepEqual(desc.products.map((product) => product.id), [
    'demo-exemple-simple', 'demo-exemple-formats', 'demo-exemple-identifiants', 'demo-exemple-prix',
  ]);
  const free = await query({ categories: ['exemple-special'], maxPrice: 0 });
  assert.equal(free.total, 1);
  assert.equal(free.products[0].id, 'demo-exemple-formats');
  assert.equal(free.max_price, 9); // borne calculée avant le filtre de prix
  const available = await query({ categories: ['exemple-special'], inStock: true, sort: 'name' });
  assert.deepEqual(available.products.map((product) => product.id),
    ['demo-exemple-formats', 'demo-exemple-prix', 'demo-exemple-simple']);
  const discounted = await query({ categories: ['exemple-special'], discounted: true });
  assert.deepEqual(discounted.products.map((product) => product.id), ['demo-exemple-formats']);
  assert.equal((await query({ search: '%' })).total, 1); // recherche littérale, pas un joker SQL
  assert.equal((await query({ search: 'marque exemple' })).products[0].id, 'demo-exemple-simple');
  assert.equal((await query({ categories: ['exemple-special', 'exemple-categorie'] })).total, 1009);
  assert.equal((await query({ categories: ['exemple-inexistant'] })).total, 0);
  assert.equal((await query({ categories: ['exemple-inexistant'] })).max_price, null);

  for (const invalid of [{ page: 0 }, { page: 1000001 }, { limit: 101 }, { sort: 'invalide' },
    { maxPrice: -1 }, { maxPrice: 0.0001 }, { search: 'x'.repeat(201) },
    { categories: Array(11).fill('exemple') }]) {
    await assert.rejects(query(invalid), /CATALOG_FILTER_INVALID/);
  }

  const permissions = await db.query(`select
    has_function_privilege('anon', 'public.catalog_products_v1(text,text[],boolean,boolean,numeric,text,integer,integer)', 'execute') as anon,
    has_function_privilege('authenticated', 'public.catalog_products_v1(text,text[],boolean,boolean,numeric,text,integer,integer)', 'execute') as authenticated,
    has_function_privilege('service_role', 'public.catalog_products_v1(text,text[],boolean,boolean,numeric,text,integer,integer)', 'execute') as service_role`);
  assert.deepEqual(permissions.rows[0], { anon: false, authenticated: false, service_role: true });
  const unchanged = await db.query('select count(*)::integer as total, sum(count_in_stock)::integer as stock from public.products');
  assert.deepEqual(unchanged.rows[0], { total: 1010, stock: 2020 });

  // Les variantes corrompues restent visibles sans prix, jamais assimilées à zéro.
  await db.exec(`insert into public.products(id, name, description, category, price, count_in_stock)
    values ('demo-exemple-bords', 'Exemple cas limites', 'Fictif', 'exemple-bords', 7, 0)`);
  const invalidVariations = [
    [null],
    [{ _id: 42, price: 3, countInStock: 2 }],
    [{ _id: '\u00a0format', price: 3, countInStock: 2 }],
    [{ _id: '💚'.repeat(128), price: 3, countInStock: 2 }],
    [{ _id: 'demo-exemple-bords-variation-2', price: 3, countInStock: 2 }, { price: 2, countInStock: 2 }],
    [{ _id: 'format-exemple', weight: {}, price: 3, countInStock: 2 }],
  ];
  for (const variations of invalidVariations) {
    await db.query('update public.products set variations=$1::jsonb where id=$2', [JSON.stringify(variations), 'demo-exemple-bords']);
    const shown = await query({ categories: ['exemple-bords'] });
    assert.equal(shown.total, 1);
    assert.equal(shown.max_price, null);
    assert.equal((await query({ categories: ['exemple-bords'], maxPrice: 9 })).total, 0);
    assert.equal((await query({ categories: ['exemple-bords'], inStock: true })).total, 0);
  }
  await db.query('update public.products set variations=$1::jsonb where id=$2', [JSON.stringify([
    { _id: null, price: '\t3.000\n', countInStock: ' 2 ' },
    { price: null, countInStock: 0 },
  ]), 'demo-exemple-bords']);
  const validSynthetic = await query({ categories: ['exemple-bords'], maxPrice: 3, inStock: true });
  assert.equal(validSynthetic.total, 1);
  assert.equal(validSynthetic.max_price, 7);

  await db.exec('set role service_role');
  assert.equal((await query({ categories: ['exemple-bords'] })).total, 1);
  await db.exec('reset role');
  await db.exec('set role anon');
  await assert.rejects(query(), /permission denied/i);
  await db.exec('reset role');
  console.log('Catalogue SQL : pagination au-delà de 1 000, recherche, prix, formats, filtres et droits vérifiés sans mutation.');
} finally {
  await db.close();
}
