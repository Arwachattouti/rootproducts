/**
 * Producteurs et ateliers : contrats vérifiés sur un Supabase en mémoire.
 *
 * On teste les règles qui comptent pour le public :
 *  - seuls les producteurs/ateliers « published » sortent en lecture publique ;
 *  - un e-mail de contact n'est jamais exposé s'il n'a pas été rendu public ;
 *  - une réservation ne dépasse jamais les places restantes, ni un atelier passé ;
 *  - la capacité ne peut pas descendre sous les places déjà réservées.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

type Row = Record<string, any>;

const db: Record<string, Row[]> = {};
let counter = 0;

const reset = () => {
  for (const key of Object.keys(db)) delete db[key];
  counter = 0;
};

const matches = (row: Row, filters: Record<string, any> = {}) =>
  Object.entries(filters).every(([key, condition]) => {
    if (condition && typeof condition === 'object') {
      const { operator, value } = condition as { operator: string; value: any };
      if (operator === 'neq') return String(row[key]) !== String(value);
      if (operator === 'eq') return String(row[key]) === String(value);
      return true;
    }
    return String(row[key]) === String(condition);
  });

jest.mock('../db/supabaseRest', () => ({
  DatabaseError: class DatabaseError extends Error {
    constructor(message: string, public readonly status?: number, public readonly code?: string) {
      super(message);
      this.name = 'DatabaseError';
    }
  },
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    let rows = (db[table] || []).filter((row) => matches(row, options.filters));
    if (options.order) {
      const [field, direction] = String(options.order).split('.');
      rows = [...rows].sort((a, b) => {
        const left = a[field] ?? '';
        const right = b[field] ?? '';
        const result = left > right ? 1 : left < right ? -1 : 0;
        return direction === 'desc' ? -result : result;
      });
    }
    return rows.slice(0, options.limit || 1000).map((row) => ({ ...row }));
  }),
  selectOne: jest.fn(async (table: string, filters: Record<string, any>) => {
    const row = (db[table] || []).find((candidate) => matches(candidate, filters));
    return row ? { ...row } : null;
  }),
  insertRow: jest.fn(async (table: string, row: Row) => {
    counter += 1;
    const created = { ...row, id: row.id || `${table}-${counter}` };
    db[table] = [...(db[table] || []), created];
    return { ...created };
  }),
  updateRows: jest.fn(async (table: string, filters: Record<string, any>, changes: Row) => {
    const updated: Row[] = [];
    db[table] = (db[table] || []).map((row) => {
      if (!matches(row, filters)) return row;
      const next = { ...row, ...changes };
      updated.push({ ...next });
      return next;
    });
    return updated;
  }),
  deleteRows: jest.fn(async (table: string, filters: Record<string, any>) => {
    const before = (db[table] || []).length;
    db[table] = (db[table] || []).filter((row) => !matches(row, filters));
    return before - (db[table] || []).length;
  }),
}));

import {
  createProducer,
  deleteProducer,
  getProducerForProduct,
  getPublishedProducerBySlug,
  listAllProducers,
  getProducerById,
  listPublishedProducers,
  setProducerForProduct,
  updateProducer,
  ProducerError,
} from '../services/ProducerService';
import {
  createBooking,
  createWorkshop,
  getWorkshopById,
  listPublishedWorkshops,
  updateBookingStatus,
  updateWorkshop,
  WorkshopError,
} from '../services/WorkshopService';

const iso = (days: number) => new Date(Date.now() + days * 86400000).toISOString();

const seatsLeftFor = async (workshopId: string) => (await getWorkshopById(workshopId))?.seatsLeft;

const producerInput = {
  name: 'Ferme des Oliviers',
  locality: 'Sidi Bou Ali',
  specialty: 'Huile d’olive',
  history: 'Une exploitation familiale qui presse ses olives à froid depuis trois générations.',
  status: 'published' as const,
  displayOrder: 1,
};

beforeEach(() => {
  reset();
  db.products = [
    { id: 'p1', name: 'Huile de lentisque' },
    { id: 'p2', name: 'Laurier séché' },
  ];
});

describe('Producteurs — lecture publique', () => {
  it('ne renvoie que les producteurs publiés', async () => {
    await createProducer(producerInput);
    await createProducer({ ...producerInput, name: 'Brouillon', status: 'draft' });

    const published = await listPublishedProducers();
    expect(published).toHaveLength(1);
    expect(published[0].name).toBe('Ferme des Oliviers');

    const all = await listAllProducers();
    expect(all).toHaveLength(2);
  });

  it('masque l’e-mail de contact tant qu’il n’est pas explicitement public', async () => {
    await createProducer({ ...producerInput, slug: 'prive', contactEmail: 'ferme@exemple.tn', contactPublic: false });
    await createProducer({ ...producerInput, slug: 'public', contactEmail: 'contact@exemple.tn', contactPublic: true, displayOrder: 2 });

    const prive = await getPublishedProducerBySlug('prive');
    expect(prive?.contactEmail).toBeNull();

    const pub = await getPublishedProducerBySlug('public');
    expect(pub?.contactEmail).toBe('contact@exemple.tn');
  });

  it('refuse un contact public sans adresse e-mail', async () => {
    await expect(
      createProducer({ ...producerInput, contactPublic: true })
    ).rejects.toBeInstanceOf(ProducerError);
  });

  it('génère un slug et refuse les doublons', async () => {
    const created = await createProducer({ ...producerInput, name: 'Domaine Al Baraka' });
    expect(created?.slug).toBe('domaine-al-baraka');

    await expect(createProducer({ ...producerInput, name: 'Domaine Al Baraka' })).rejects.toMatchObject({
      code: 'DUPLICATE_SLUG',
    });
  });

  it('valide les champs obligatoires', async () => {
    await expect(createProducer({ ...producerInput, history: 'trop court' })).rejects.toMatchObject({
      code: 'INVALID_PRODUCER',
    });
    await expect(createProducer({ ...producerInput, locality: '' })).rejects.toMatchObject({
      code: 'INVALID_PRODUCER',
    });
  });

  it('dépublie sans supprimer : le producteur disparaît du public', async () => {
    const created = await createProducer(producerInput);
    await updateProducer(String(created!.id), { status: 'draft' });

    expect(await getPublishedProducerBySlug(created!.slug)).toBeNull();
    expect(await listAllProducers()).toHaveLength(1);
  });
});

describe('Producteurs — liens produits', () => {
  it('synchronise les produits liés', async () => {
    const created = await createProducer({ ...producerInput, productIds: ['p1', 'p2'] });
    expect(created?.productIds).toEqual(['p1', 'p2']);

    await updateProducer(String(created!.id), { productIds: ['p2'] });
    const fresh = await getPublishedProducerBySlug(created!.slug);
    expect(fresh?.productIds).toEqual(['p2']);
  });

  it('retrouve le producteur d’un produit', async () => {
    await createProducer({ ...producerInput, productIds: ['p1'] });
    const link = await getProducerForProduct('p1');
    expect(link?.name).toBe('Ferme des Oliviers');
    expect(await getProducerForProduct('inconnu')).toBeNull();
  });

  it('refuse un produit inexistant', async () => {
    await expect(createProducer({ ...producerInput, productIds: ['fantome'] })).rejects.toMatchObject({
      code: 'UNKNOWN_PRODUCT',
    });
  });

  it('supprime un producteur', async () => {
    const created = await createProducer(producerInput);
    await expect(deleteProducer(String(created!.id))).resolves.toEqual({ id: created!.id });
    expect(await listAllProducers()).toHaveLength(0);
  });
});

describe('Bout en bout — un produit créé dans l’admin apparaît sur la fiche producteur', () => {
  it('rattache un produit neuf au producteur choisi et le fait apparaître en lecture publique', async () => {
    // 1. Le producteur existe et est publié (créé depuis /admin/producers).
    const producer = await createProducer(producerInput);
    expect(await getPublishedProducerBySlug(producer!.slug)).toMatchObject({ productIds: [] });

    // 2. Le catalogue crée un produit (POST /api/products).
    db.products.push({ id: 'p9', name: 'Miel de romarin', price: 24, countInStock: 6, isDemo: false });

    // 3. La fiche produit choisit son producteur (PUT /api/producers/by-product/:id).
    const link = await setProducerForProduct('p9', String(producer!.id));
    expect(link.producerIds).toEqual([String(producer!.id)]);

    // 4. La fiche producteur publique expose bien le produit…
    const portrait = await getPublishedProducerBySlug(producer!.slug);
    expect(portrait?.productIds).toContain('p9');

    // …et la fiche produit retrouve le producteur (« Produit par … »).
    expect(await getProducerForProduct('p9')).toMatchObject({ slug: producer!.slug });
  });

  it('ne crée pas de doublon quand on réenregistre le même rattachement', async () => {
    const producer = await createProducer(producerInput);
    await setProducerForProduct('p1', String(producer!.id));
    await setProducerForProduct('p1', String(producer!.id));

    const links = db.producer_products || [];
    expect(links.filter((row) => row.productId === 'p1')).toHaveLength(1);
    expect((await listPublishedProducers())[0].productIds).toEqual(['p1']);
  });

  it('remplace l’ancien producteur quand on en choisit un autre', async () => {
    const first = await createProducer(producerInput);
    const second = await createProducer({ ...producerInput, name: 'Deuxième ferme', slug: 'deuxieme-ferme' });

    await setProducerForProduct('p1', String(first!.id));
    await setProducerForProduct('p1', String(second!.id));

    const oldPortrait = await getPublishedProducerBySlug(first!.slug);
    expect(oldPortrait?.productIds).not.toContain('p1');
    expect(await getProducerForProduct('p1')).toMatchObject({ slug: 'deuxieme-ferme' });
  });

  it('détache le produit quand le champ producteur est vidé', async () => {
    const producer = await createProducer(producerInput);
    await setProducerForProduct('p1', String(producer!.id));
    await setProducerForProduct('p1', null);

    expect((await getPublishedProducerBySlug(producer!.slug))?.productIds).toEqual([]);
    expect(await getProducerForProduct('p1')).toBeNull();
  });

  it('refuse un produit ou un producteur inexistant', async () => {
    const producer = await createProducer(producerInput);
    await expect(setProducerForProduct('fantome', String(producer!.id))).rejects.toMatchObject({
      code: 'PRODUCT_NOT_FOUND',
    });
    await expect(setProducerForProduct('p1', 'producteur-fantome')).rejects.toMatchObject({
      code: 'PRODUCER_NOT_FOUND',
    });
  });

  it('accepte un brouillon mais ne l’expose pas avant publication', async () => {
    const draft = await createProducer({ ...producerInput, name: 'Ferme en préparation', status: 'draft' });
    await setProducerForProduct('p2', String(draft!.id));

    expect(await listPublishedProducers()).toHaveLength(0);
    expect(await getProducerForProduct('p2')).toBeNull();
    expect((await getProducerById(String(draft!.id)))?.productIds).toEqual(['p2']);
  });
});

const workshopInput = {
  title: 'Tailler l’olivier en hiver',
  location: 'Oliviers de Sidi Bou Ali',
  durationMinutes: 120,
  price: 35,
  startsAt: iso(10),
  capacity: 4,
  status: 'published' as const,
  summary: 'Une matinée aux côtés du producteur.',
};

describe('Ateliers — publication', () => {
  it('ne publie que les ateliers publiés', async () => {
    await createWorkshop(workshopInput);
    await createWorkshop({ ...workshopInput, title: 'Brouillon d’atelier', status: 'draft' });

    const published = await listPublishedWorkshops();
    expect(published).toHaveLength(1);
    expect(published[0].slug).toBe('tailler-l-olivier-en-hiver');
    expect(published[0].seatsLeft).toBe(4);
  });

  it('valide date, capacité et prix', async () => {
    await expect(createWorkshop({ ...workshopInput, startsAt: 'pas une date' })).rejects.toMatchObject({
      code: 'INVALID_DATE',
    });
    await expect(createWorkshop({ ...workshopInput, capacity: 0 })).rejects.toMatchObject({
      code: 'INVALID_CAPACITY',
    });
    await expect(createWorkshop({ ...workshopInput, price: -1 })).rejects.toMatchObject({
      code: 'INVALID_PRICE',
    });
  });
});

describe('Ateliers — réservations', () => {
  it('crée une réservation en attente et décrémente les places', async () => {
    const workshop = await createWorkshop(workshopInput);
    const booking = await createBooking(workshop!.slug, {
      name: 'Amine',
      email: 'amine@exemple.tn',
      seats: 2,
    });

    expect(booking.status).toBe('pending');
    expect(await seatsLeftFor(String(workshop!.id))).toBe(2);
  });

  it('refuse de dépasser les places restantes', async () => {
    const workshop = await createWorkshop(workshopInput);
    await createBooking(workshop!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 3 });

    await expect(
      createBooking(workshop!.slug, { name: 'Leila', email: 'leila@exemple.tn', seats: 2 })
    ).rejects.toMatchObject({ code: 'NOT_ENOUGH_SEATS', statusCode: 409 });

    // 3 places prises sur 4 : une seule place encore réservable.
    const last = await createBooking(workshop!.slug, { name: 'Leila', email: 'leila@exemple.tn', seats: 1 });
    expect(last.seats).toBe(1);
    await expect(
      createBooking(workshop!.slug, { name: 'Youssef', email: 'youssef@exemple.tn', seats: 1 })
    ).rejects.toMatchObject({ message: 'Cet atelier est complet.' });
  });

  it('refuse un atelier passé, non publié ou inexistant', async () => {
    const past = await createWorkshop({ ...workshopInput, title: 'Atelier passé', startsAt: iso(-2) });
    await expect(
      createBooking(past!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 1 })
    ).rejects.toMatchObject({ code: 'WORKSHOP_PAST' });

    const draft = await createWorkshop({ ...workshopInput, title: 'Atelier brouillon', status: 'draft' });
    await expect(
      createBooking(draft!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 1 })
    ).rejects.toMatchObject({ code: 'WORKSHOP_NOT_OPEN' });

    await expect(
      createBooking('atelier-fantome', { name: 'Amine', email: 'amine@exemple.tn', seats: 1 })
    ).rejects.toMatchObject({ code: 'WORKSHOP_NOT_FOUND' });
  });

  it('valide les coordonnées et le nombre de places', async () => {
    const workshop = await createWorkshop(workshopInput);
    await expect(createBooking(workshop!.slug, { name: 'A', email: 'amine@exemple.tn', seats: 1 })).rejects.toBeInstanceOf(WorkshopError);
    await expect(createBooking(workshop!.slug, { name: 'Amine', email: 'pas-un-email', seats: 1 })).rejects.toMatchObject({ code: 'INVALID_EMAIL' });
    await expect(createBooking(workshop!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 11 })).rejects.toMatchObject({ code: 'INVALID_SEATS' });
  });

  it('libère les places quand une réservation est annulée', async () => {
    const workshop = await createWorkshop(workshopInput);
    const booking = await createBooking(workshop!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 4 });
    expect(await seatsLeftFor(String(workshop!.id))).toBe(0);

    await updateBookingStatus(String(booking.id), 'cancelled');
    expect(await seatsLeftFor(String(workshop!.id))).toBe(4);
  });

  it('interdit de réduire la capacité sous les places réservées', async () => {
    const workshop = await createWorkshop(workshopInput);
    await createBooking(workshop!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 3 });

    await expect(updateWorkshop(String(workshop!.id), { capacity: 2 })).rejects.toMatchObject({
      code: 'CAPACITY_BELOW_BOOKINGS',
    });
    await expect(updateWorkshop(String(workshop!.id), { capacity: 5 })).resolves.toMatchObject({ capacity: 5 });
  });

  it('ne réactive pas une réservation annulée si l’atelier est plein', async () => {
    const workshop = await createWorkshop(workshopInput);
    const first = await createBooking(workshop!.slug, { name: 'Amine', email: 'amine@exemple.tn', seats: 2 });
    await updateBookingStatus(String(first.id), 'cancelled');
    await createBooking(workshop!.slug, { name: 'Leila', email: 'leila@exemple.tn', seats: 4 });

    await expect(updateBookingStatus(String(first.id), 'confirmed')).rejects.toMatchObject({
      code: 'NOT_ENOUGH_SEATS',
    });
  });
});
