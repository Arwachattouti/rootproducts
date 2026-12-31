import { describe, expect, it } from 'vitest';
import { readCatalogFilters, updateCatalogParam } from './catalogFilters';

describe('critères du catalogue dans l’URL', () => {
  it('conserve les filtres, la page et le prix zéro au rechargement', () => {
    const filters = readCatalogFilters(new URLSearchParams('search=miel+exemple&category=huile,miel&sortBy=price-desc&inStock=true&discounted=true&maxPrice=0&page=3'));
    expect(filters).toEqual({ search: 'miel exemple', category: 'huile,miel', sortBy: 'price-desc', inStock: true, discounted: true, maxPrice: 0, page: 3, limit: 20 });
  });

  it('ignore les critères malformés plutôt que de les transmettre à l’API', () => {
    const filters = readCatalogFilters(new URLSearchParams('category=huile,,miel&sortBy=incorrect&maxPrice=-1&page=1000001&inStock=yes'));
    expect(filters).toEqual({ search: undefined, category: undefined, sortBy: 'default', inStock: undefined, discounted: undefined, maxPrice: undefined, page: 1, limit: 20 });
  });

  it('conserve les autres critères mais remet la pagination à zéro lors d’un filtre', () => {
    const original = new URLSearchParams('search=miel&category=huile&page=4&sortBy=name');
    const changed = updateCatalogParam(original, 'category', 'huile,miel');
    expect(changed.get('search')).toBe('miel');
    expect(changed.get('sortBy')).toBe('name');
    expect(changed.get('category')).toBe('huile,miel');
    expect(changed.has('page')).toBe(false);
    expect(original.get('page')).toBe('4');
    expect(updateCatalogParam(changed, 'page', '2').get('search')).toBe('miel');
  });
});
