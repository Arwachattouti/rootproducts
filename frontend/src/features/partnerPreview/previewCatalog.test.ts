import { describe, expect, it } from 'vitest';
import type { Product } from '../../types';
import type { ProductDraft } from './PartnerDemoContext';
import { emptyTraceability } from './traceability';
import { previewCatalogPage, previewProducts } from './previewCatalog';

const draft = (status: ProductDraft['status'], name = 'Exemple de miel'): ProductDraft => ({
  id: `fictif-${status}`, name, category: 'miel', description: 'Description fictive', price: '0',
  variations: '', stockOwner: 'producer', stock: '2', origin: 'Origine fictive', imageName: 'fictive.jpg',
  imageAlt: 'Photo fictive', traceability: emptyTraceability(), status, refusalReason: '',
});
const product = (id: string, name: string, price: number): Product => ({
  _id: id, name, description: `Description ${name}`, price, originalPrice: price + 2,
  category: 'miel', countInStock: 1, variations: [], images: [], origin: 'Tunisie',
  ingredients: [], benefits: [], rating: 0, reviewCount: 0, isDemo: false,
});

describe('liste de catalogue de l’aperçu', () => {
  it('mélange les fiches publiques et les seuls exemples approuvés, sans téléverser leur photo', () => {
    const file = new File(['photo fictive'], 'fictive.jpg', { type: 'image/jpeg' });
    const result = previewProducts([product('p1', 'Miel public', 12)], [
      draft('draft'), draft('submitted'), draft('refused'), { ...draft('approved'), imageFile: file },
    ]);
    expect(result.map((item) => item.previewSource)).toEqual(['example', 'public']);
    expect(result[0]).toMatchObject({ name: 'Exemple de miel', isDemo: true, price: 0, countInStock: 2, images: [], previewPhoto: file, previewPhotoAlt: 'Photo fictive' });
    expect(result[1]).toMatchObject({ name: 'Miel public', isDemo: false });
  });

  it('applique recherche, catégorie, stock et prix avant pagination', () => {
    const items = previewProducts([
      product('p1', 'Miel public', 12), product('p2', 'Miel de montagne', 8),
      { ...product('p3', 'Huile publique', 20), category: 'huile', countInStock: 0 },
    ], [draft('approved')]);
    const filtered = previewCatalogPage(items, { category: 'miel', search: 'miel', inStock: true, maxPrice: 9, sortBy: 'price-asc', page: 1, limit: 1 });
    expect(filtered.pagination).toMatchObject({ total: 2, pages: 2, hasNextPage: true });
    expect(filtered.maxPrice).toBe(12); // la borne ne rétrécit pas avec le prix maximum actif
    expect(filtered.data[0].previewSource).toBe('example');
    expect(previewCatalogPage(items, { category: 'miel', maxPrice: 9, sortBy: 'price-asc', page: 2, limit: 1 }).data[0].name).toBe('Miel de montagne');
  });

  it('ne devine pas le stock lorsqu’il est géré par ROOT et filtre les promotions réelles', () => {
    const managedByRoot = { ...draft('approved'), stockOwner: 'root' as const, stock: '' };
    const items = previewProducts([product('p1', 'Miel public', 12)], [managedByRoot]);
    expect(items[0].countInStock).toBeUndefined();
    const available = previewCatalogPage(items, { inStock: true, discounted: true });
    expect(available.data.map((item) => item.name)).toEqual(['Miel public']);
  });
});
