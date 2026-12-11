import { describe, it, expect } from 'vitest';
import { productPath } from './productUrl';
import { blogPath } from './blogUrl';

describe('productPath', () => {
  it('préfère le slug enregistré en base', () => {
    expect(productPath({ slug: 'huile-olive-extra', _id: 'a1b2c3' })).toBe(
      '/product/huile-olive-extra',
    );
  });

  it('retombe sur l’identifiant quand aucun slug n’existe', () => {
    expect(productPath({ _id: 'a1b2c3' })).toBe('/product/a1b2c3');
    expect(productPath({ slug: '   ', _id: 'a1b2c3' })).toBe('/product/a1b2c3');
  });

  it('ne fabrique pas d’URL quand le produit est absent', () => {
    expect(productPath(null)).toBe('/products');
    expect(productPath({})).toBe('/products');
  });
});

describe('blogPath', () => {
  it('préfère le slug de l’article', () => {
    expect(blogPath({ slug: 'recolte-des-olives', _id: 'b1' })).toBe(
      '/blog/recolte-des-olives',
    );
  });

  it('retombe sur l’identifiant historique', () => {
    expect(blogPath({ _id: 'b1' })).toBe('/blog/b1');
    expect(blogPath(undefined)).toBe('/blog');
  });
});
