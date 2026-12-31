import { describe, expect, it } from 'vitest';
import { isPreviewImage, readPreviewCatalog } from './usePreviewCatalog';

const product = {
  _id: 'exemple-public', name: 'Produit public fictif', description: 'Description fictive', category: 'miel',
  origin: 'Tunisie', images: ['/images/produits/laurier.jpg', 'https://autre.invalid/image.jpg'],
  ingredients: [], benefits: [], variations: [], isDemo: false,
  reviews: [{ name: 'personne privée' }], userId: 'utilisateur privé',
};
const data = (items: unknown[]) => ({ data: items, fetchedAt: '2026-12-30T12:00:00.000Z', incomplete: false });

describe('lecture frontend du catalogue public en aperçu', () => {
  it('ne conserve que les champs utiles et les images autorisées', () => {
    const result = readPreviewCatalog(data([product]));
    expect(result.data[0].images).toEqual(['/images/produits/laurier.jpg']);
    expect(result.data[0]).not.toHaveProperty('reviews');
    expect(result.data[0]).not.toHaveProperty('userId');
    expect(isPreviewImage('https://res.cloudinary.com/dxk2lvcjy/image/upload/v1/images/a.jpg')).toBe(true);
    expect(isPreviewImage('https://res.cloudinary.com/autre/image/upload/a.jpg')).toBe(false);
    expect(isPreviewImage('/images/../prive.jpg')).toBe(false);
  });

  it('refuse une liste malformée, un produit démo et les identifiants dupliqués', () => {
    expect(() => readPreviewCatalog({ data: [], fetchedAt: 'invalide', incomplete: false })).toThrow();
    expect(() => readPreviewCatalog(data([{ ...product, isDemo: true }]))).toThrow();
    expect(() => readPreviewCatalog(data([product, product]))).toThrow();
  });
});
