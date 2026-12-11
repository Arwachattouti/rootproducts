import { describe, expect, it } from 'vitest';
import {
  ALL_CATEGORY_VALUES,
  ALL_PRODUCTS_FAMILY,
  PRODUCT_FAMILIES,
  familyHref,
  findFamily,
  productInFamily,
  productsInFamilyId,
} from './productFamilies';

/**
 * P1-1 : une seule source de familles pour l'en-tête, l'accueil et la
 * boutique. Ces tests figent les défauts constatés dans l'audit du
 * 6 décembre 2026 :
 *  - trois entrées de menu (`grains`, `saison`, `divers`) qui ne
 *    correspondaient à AUCUN produit ;
 *  - 10 produits sur 17 inatteignables depuis le menu.
 */

/** Les 13 catégories réellement présentes en base (audit §1). */
const CATEGORIES_EN_BASE = [
  'poudre',
  'graines',
  'plantes aromatiques',
  'produits céréaliers',
  'condiments',
  'confiture',
  'miel',
  'sauce',
  'pâtes traditionnelles',
  'kit',
  'huile',
  'fruits secs',
  'produit de la saison',
];

describe('familles de produits : couverture du catalogue', () => {
  it('couvre les 13 catégories réelles, sans doublon', () => {
    expect(ALL_CATEGORY_VALUES.slice().sort()).toEqual(CATEGORIES_EN_BASE.slice().sort());
    expect(new Set(ALL_CATEGORY_VALUES).size).toBe(ALL_CATEGORY_VALUES.length);
  });

  it('ne réintroduit aucune des valeurs fantômes de l’ancien menu', () => {
    for (const ghost of ['grains', 'saison', 'divers']) {
      expect(ALL_CATEGORY_VALUES).not.toContain(ghost);
    }
  });

  it('donne un identifiant d’URL et un libellé à chaque famille', () => {
    for (const family of PRODUCT_FAMILIES) {
      expect(family.id).toMatch(/^[a-z0-9-]+$/);
      expect(family.label.trim().length).toBeGreaterThan(0);
      expect(family.categories.length).toBeGreaterThan(0);
    }
    // Aucun identifiant dupliqué (sinon deux familles se confondent).
    expect(new Set(PRODUCT_FAMILIES.map((f) => f.id)).size).toBe(PRODUCT_FAMILIES.length);
  });

  it('« Toute la collection » ne filtre rien et ne porte pas de catégories', () => {
    expect(ALL_PRODUCTS_FAMILY.categories).toEqual([]);
    expect(familyHref(ALL_PRODUCTS_FAMILY)).toBe('/products');
  });
});

describe('liens de famille', () => {
  it('encode l’identifiant de famille dans l’URL de la boutique', () => {
    expect(familyHref({ id: 'epices' })).toBe('/products?category=epices');
  });

  it('retrouve une famille par son identifiant', () => {
    expect(findFamily('cereales')?.label).toBe('Céréales & pâtes');
    expect(findFamily('inconnue')).toBeUndefined();
  });
});

describe('filtrage de la boutique', () => {
  const catalogue = [
    { name: 'Harissa', category: 'condiments' },
    { name: 'Mloukhia en poudre', category: 'poudre' },
    { name: 'Semoule fine', category: 'graines' },
    { name: 'Pâtes artisanales', category: 'pâtes traditionnelles' },
    { name: 'Farine de blé', category: 'produits céréaliers' },
    { name: 'Miel de thym', category: 'miel' },
    { name: 'Confiture de figue', category: 'confiture' },
    { name: 'Romarin séché', category: 'plantes aromatiques' },
    { name: 'Kit infusion', category: 'kit' },
    { name: 'Amandes', category: 'fruits secs' },
    { name: 'Dattes de Tozeur', category: 'produit de la saison' },
  ];

  it('chaque famille renvoie au moins un produit', () => {
    for (const family of PRODUCT_FAMILIES) {
      const found = catalogue.filter((product) => productInFamily(product, family));
      expect(found.length, `famille vide : ${family.id}`).toBeGreaterThan(0);
    }
  });

  it('sans filtre, tout le catalogue est renvoyé', () => {
    expect(productsInFamilyId(catalogue, null)).toHaveLength(catalogue.length);
    expect(productsInFamilyId(catalogue, '')).toHaveLength(catalogue.length);
  });

  it('filtre par identifiant de famille', () => {
    const cereales = productsInFamilyId(catalogue, 'cereales');
    expect(cereales.map((p) => p.name)).toEqual([
      'Semoule fine',
      'Pâtes artisanales',
      'Farine de blé',
    ]);
  });

  it('accepte les anciennes URLs qui contenaient les catégories brutes', () => {
    // Avant le lot, le menu construisait `?category=condiments%2Csauce%2Cpoudre`.
    const legacy = productsInFamilyId(catalogue, 'condiments,sauce,poudre');
    expect(legacy.map((p) => p.name)).toEqual(['Harissa', 'Mloukhia en poudre']);
  });

  it('ignore la casse et les espaces autour de la catégorie', () => {
    const catalogue2 = [{ name: 'Test', category: ' Plantes Aromatiques ' }];
    expect(productsInFamilyId(catalogue2, 'plantes')).toHaveLength(1);
  });

  it('une catégorie inconnue ne renvoie aucun produit (et ne plante pas)', () => {
    expect(productsInFamilyId(catalogue, 'divers')).toEqual([]);
    expect(productsInFamilyId<{ category?: string | null }>([{}], 'epices')).toEqual([]);
  });
});
