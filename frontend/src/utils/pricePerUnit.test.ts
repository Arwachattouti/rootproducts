import { describe, expect, it } from 'vitest';
import {
  formatPricePerKilo,
  parseWeight,
  pricePerKilo,
  pricePerLitre,
  pricePerReference,
} from './pricePerUnit';

/**
 * P1-7 : le prix de référence ne doit jamais être inventé. Ces tests couvrent
 * les formats réellement présents en base (« 250g », « 1 kg », « 100ml ») et
 * les cas où il faut refuser de calculer.
 */

describe('parseWeight', () => {
  it('lit les formats du catalogue', () => {
    expect(parseWeight('250g')).toEqual({ value: 250, unit: 'g', grams: 250 });
    expect(parseWeight('1 kg')).toEqual({ value: 1, unit: 'kg', grams: 1000 });
    expect(parseWeight('100ml')?.grams).toBeNull();
    expect(parseWeight('75 cl')?.unit).toBe('cl');
  });

  it('accepte la virgule décimale et la casse', () => {
    expect(parseWeight('1,5 KG')?.grams).toBe(1500);
    expect(parseWeight('0.5kg')?.grams).toBe(500);
  });

  it('accepte les unités écrites en toutes lettres', () => {
    expect(parseWeight('500 grammes')?.grams).toBe(500);
    expect(parseWeight('2 litres')?.unit).toBe('l');
  });

  it('refuse tout ce qui n’est pas un poids exploitable', () => {
    expect(parseWeight(undefined)).toBeNull();
    expect(parseWeight('')).toBeNull();
    expect(parseWeight('grand')).toBeNull();
    expect(parseWeight('250')).toBeNull(); // sans unité : inutilisable
    expect(parseWeight('0 g')).toBeNull();
    expect(parseWeight('-250g')).toBeNull();
  });
});

describe('prix au kilo', () => {
  it('calcule sur les formats du catalogue', () => {
    // 12,500 DT pour 250 g = 50 DT/kg
    expect(pricePerKilo(12.5, '250g')).toBeCloseTo(50, 5);
    // 20 DT pour 1 kg = 20 DT/kg
    expect(pricePerKilo(20, '1 kg')).toBeCloseTo(20, 5);
    // 8 DT pour 500 g = 16 DT/kg
    expect(pricePerKilo(8, '500 g')).toBeCloseTo(16, 5);
  });

  it('ne convertit pas un volume en masse', () => {
    expect(pricePerKilo(15, '500ml')).toBeNull();
    expect(pricePerKilo(15, '1 l')).toBeNull();
  });

  it('refuse de calculer sans poids lisible ou sans prix', () => {
    expect(pricePerKilo(10, undefined)).toBeNull();
    expect(pricePerKilo(10, 'lot de 3')).toBeNull();
    expect(pricePerKilo(0, '250g')).toBeNull();
    expect(pricePerKilo(Number.NaN, '250g')).toBeNull();
  });

  it('formate avec le formateur fourni', () => {
    expect(formatPricePerKilo(12.5, '250g', (v) => `${v.toFixed(3)} DT`)).toBe('50.000 DT/kg');
    expect(formatPricePerKilo(12.5, '100ml', (v) => `${v} DT`)).toBeNull();
  });
});

describe('prix au litre', () => {
  it('calcule sur les volumes', () => {
    expect(pricePerLitre(15, '1 l')).toBeCloseTo(15, 5);
    expect(pricePerLitre(9, '75 cl')).toBeCloseTo(12, 5);
    expect(pricePerLitre(6, '500ml')).toBeCloseTo(12, 5);
  });

  it('ne s’applique pas à une masse', () => {
    expect(pricePerLitre(9, '500g')).toBeNull();
  });
});

describe('prix de référence (affiché sur la fiche)', () => {
  it('choisit le kilo pour une masse et le litre pour un volume', () => {
    expect(pricePerReference(12.5, '250g')).toEqual({ value: 50, label: 'kg' });
    expect(pricePerReference(9, '75 cl')?.label).toBe('L');
  });

  it('ne renvoie rien quand la comparaison n’a pas de sens', () => {
    expect(pricePerReference(12.5, 'un pot')).toBeNull();
  });
});
