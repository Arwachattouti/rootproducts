import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../types';
import { PRODUCT_IMAGE_FALLBACK } from './ProductImage';
import { createMapProductPopup, getMapProductStatus, getProductCoordinates } from './mapProductPopup';

const product: Product = {
  _id: 'p-test', name: 'Produit de test', description: 'Description', price: 5.125,
  category: 'test', images: [], countInStock: 1, variations: [], origin: 'Tunis', ingredients: [], benefits: [],
  rating: 0, reviewCount: 0, location: { latitude: 36.8, longitude: 10.18 },
};

describe('données des marqueurs et infobulles', () => {
  it('ne place pas les produits sans coordonnées valides au centre de la carte', () => {
    expect(getProductCoordinates(product)).toEqual([36.8, 10.18]);
    expect(getProductCoordinates({ ...product, location: undefined })).toBeNull();
    expect(getProductCoordinates({ ...product, location: { latitude: NaN, longitude: 10 } })).toBeNull();
    expect(getProductCoordinates({ ...product, location: { latitude: 91, longitude: 10 } })).toBeNull();
  });

  it('tient compte des formats, sans inventer un stock inconnu', () => {
    expect(getMapProductStatus({ ...product, countInStock: undefined })).toBe('unknown');
    expect(getMapProductStatus({ ...product, countInStock: 0 })).toBe('out_of_stock');
    expect(getMapProductStatus({ ...product, countInStock: 0, variations: [{ _id: 'v1', weight: 'Grand', price: 8, countInStock: 2 }] })).toBe('available');
    expect(getMapProductStatus({ ...product, rating: 4.8, reviewCount: 10 })).toBe('popular');
    for (const stock of [null, -1, 0.5, '0x10', 2_147_483_648]) {
      expect(getMapProductStatus({ ...product, countInStock: stock } as unknown as Product)).toBe('unknown');
    }
    const mixed = { ...product, variations: [{ _id: 'v1', weight: 'A', price: 3, countInStock: 0 }, null] } as unknown as Product;
    expect(getMapProductStatus(mixed)).toBe('unknown');
    expect(getMapProductStatus({ ...product, variations: [{ _id: 'v1', weight: 'A', price: 3, countInStock: 2 }, null] } as unknown as Product)).toBe('unknown');
    expect(getMapProductStatus({ ...product, variations: undefined })).toBe('unknown');
  });

  it('affiche les données comme du texte, refuse les URL actives et ouvre la fiche sans HTML injecté', () => {
    const onSelect = vi.fn();
    const hostile = {
      ...product,
      _id: 'test" onclick="alert(1)',
      name: '<img src=x onerror=alert(1)>',
      description: '<script>window.executed=true</script>',
      origin: '<svg onload=alert(1)>',
      weight: '<b>1 kg</b>',
      images: ['javascript:alert(1)'],
    };
    const popup = createMapProductPopup(hostile, onSelect);
    expect(popup.textContent).toContain(hostile.name);
    expect(popup.textContent).toContain(hostile.description);
    expect(popup.textContent).toContain(hostile.origin);
    expect(popup.textContent).toContain('5.125 DT');
    expect(popup.querySelectorAll('img')).toHaveLength(1);
    expect(popup.querySelector('img')?.getAttribute('src')).toBe(PRODUCT_IMAGE_FALLBACK);
    expect(popup.querySelector('script, svg, b')).toBeNull();
    expect([...popup.querySelectorAll('*')].flatMap((node) => [...node.attributes]).some((attr) => /^on/i.test(attr.name))).toBe(false);
    popup.querySelector('button')?.click();
    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith(hostile);
  });

  it('utilise le prix du premier format, et ne crée ni prix ni lien en cas de données absentes', () => {
    const withFormat = createMapProductPopup({ ...product, variations: [{ _id: 'v1', weight: 'Grand', price: 9.75, countInStock: 1 }] }, vi.fn());
    expect(withFormat.textContent).toContain('9.750 DT');
    const missing = createMapProductPopup({ ...product, _id: '', price: undefined, origin: '', countInStock: undefined }, vi.fn());
    expect(missing.textContent).toContain('Origine non renseignée');
    expect(missing.textContent).toContain('Prix non renseigné');
    expect(missing.textContent).toContain('Disponibilité non renseignée');
    expect(missing.querySelector('button')?.disabled).toBe(true);
    const invalid = createMapProductPopup({ ...product, variations: [{ _id: 'v1', weight: 'Grand', price: 1.2345, countInStock: 1 }] }, vi.fn());
    expect(invalid.textContent).toContain('Prix non renseigné');
    const fallback = createMapProductPopup({ ...product, variations: [{ _id: 'v1', weight: 'Grand', price: null, countInStock: 1 }] } as unknown as Product, vi.fn());
    expect(fallback.textContent).toContain('5.125 DT');
    const duplicate = createMapProductPopup({ ...product, variations: [
      { _id: 'v1', weight: 'A', price: 3, countInStock: 1 }, { _id: 'v1', weight: 'B', price: 4, countInStock: 1 },
    ] }, vi.fn());
    expect(duplicate.textContent).toContain('Prix non renseigné');
    expect(duplicate.textContent).toContain('Disponibilité non renseignée');
  });

  it('utilise uniquement le repli image local après une erreur de chargement', () => {
    const popup = createMapProductPopup({ ...product, images: ['https://images.example.test/produit.jpg'] }, vi.fn());
    const image = popup.querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    expect(image.getAttribute('src')).toBe(PRODUCT_IMAGE_FALLBACK);
  });
});
