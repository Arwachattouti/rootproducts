import { describe, expect, it } from 'vitest';
import {
  PRODUCER_REGIONS,
  primaryRegion,
  regionCoordinates,
  regionDescription,
  regionsInOrigin,
} from './producerRegions';

/**
 * P1-9 : les valeurs `origin` réellement présentes en base le 6 décembre 2026.
 * Le test les reprend telles quelles pour figer la façon dont elles sont lues.
 */
const ORIGINES_EN_BASE = [
  'Tunisie', // 9 produits : aucune région
  'Béja, Tunisie',
  'Nabeul, Tunisie',
  'Tunis',
  'Soliman, Tunisie',
  'Soliman, Nabeul, Tunisie', // deux villes dans une seule valeur
  'Tozeur, Tunisie',
];

describe('lecture des origines réelles', () => {
  it('reconnaît les régions citées', () => {
    expect(primaryRegion('Béja, Tunisie')).toBe('Béja');
    expect(primaryRegion('Nabeul, Tunisie')).toBe('Nabeul');
    expect(primaryRegion('Tunis')).toBe('Tunis');
    expect(primaryRegion('Tozeur, Tunisie')).toBe('Tozeur');
  });

  it('« Tunisie » seule n’est pas une région', () => {
    expect(primaryRegion('Tunisie')).toBeNull();
    expect(primaryRegion('')).toBeNull();
    expect(primaryRegion(undefined)).toBeNull();
    expect(primaryRegion(null)).toBeNull();
  });

  it('une valeur qui cite deux villes en renvoie deux, la première étant la principale', () => {
    expect(regionsInOrigin('Soliman, Nabeul, Tunisie')).toEqual(['Soliman', 'Nabeul']);
    expect(primaryRegion('Soliman, Nabeul, Tunisie')).toBe('Soliman');
  });

  it('ne confond pas une ville avec une autre (orthographe et accents)', () => {
    expect(primaryRegion('beja, tunisie')).toBe('Béja');
    // « Tunis » est contenue dans « Tunisie » : la reconnaissance doit rester
    // exacte, sinon tout le catalogue deviendrait « Tunis ».
    expect(primaryRegion('Tunisie')).toBeNull();
  });

  it('couvre chaque origine de la base sans en inventer', () => {
    const regions = ORIGINES_EN_BASE.flatMap((origin) => regionsInOrigin(origin));
    expect(new Set(regions)).toEqual(new Set(['Béja', 'Nabeul', 'Tunis', 'Soliman', 'Tozeur']));

    // Les 6 origines qui ne citent aucune région connue.
    const withoutRegion = ORIGINES_EN_BASE.filter((origin) => primaryRegion(origin) === null);
    expect(withoutRegion).toEqual(['Tunisie']);
  });
});

describe('description et coordonnées', () => {
  it('chaque région connue a une description factuelle', () => {
    for (const region of PRODUCER_REGIONS) {
      expect(region.description.trim().length).toBeGreaterThan(10);
      expect(regionDescription(region.name)).toBe(region.description);
    }
  });

  it('n’expose aucune coordonnée inventée pour une région inconnue', () => {
    expect(regionCoordinates('Béja')).toHaveLength(2);
    expect(regionCoordinates('Atlantide')).toBeNull();
  });

  it('les coordonnées restent dans les bornes de la Tunisie', () => {
    for (const region of PRODUCER_REGIONS) {
      const coordinates = regionCoordinates(region.name);
      if (!coordinates) continue;
      const [lat, lng] = coordinates;
      expect(lat).toBeGreaterThan(30);
      expect(lat).toBeLessThan(38);
      expect(lng).toBeGreaterThan(7);
      expect(lng).toBeLessThan(12);
    }
  });
});
