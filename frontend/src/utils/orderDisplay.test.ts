import { describe, expect, it } from 'vitest';
import { formatOrderAmount, formatOrderDate, formatOrderLineAmount, orderText, readOrderQuantity } from './orderDisplay';

describe('affichage fidèle des commandes', () => {
  it('affiche les millièmes et préserve le zéro explicite sans inventer un montant', () => {
    expect(formatOrderAmount('12.345')).toBe('12.345 DT');
    expect(formatOrderAmount(0)).toBe('0.000 DT');
    for (const value of [null, undefined, '', -1, 'NaN', {}, '1.2345']) {
      expect(formatOrderAmount(value)).toBe('Indisponible');
    }
  });

  it('calcule une ligne uniquement avec une quantité entière et un prix valides', () => {
    expect(readOrderQuantity('3')).toBe(3);
    expect(formatOrderLineAmount('1.234', 3)).toBe('3.702 DT');
    expect(formatOrderLineAmount(0, 2)).toBe('0.000 DT');
    for (const [price, quantity] of [[null, 1], [1, null], [1, 0], [1, 1.5], [1, '1e3'], [999_999_999, 2]]) {
      expect(formatOrderLineAmount(price, quantity)).toBe('Indisponible');
    }
  });

  it('signale une date invalide et n’affiche pas des objets comme texte', () => {
    expect(formatOrderDate('2026-12-30T10:00:00Z')).toMatch(/30 décembre 2026/);
    for (const value of [null, '', 'date invalide', {}]) expect(formatOrderDate(value)).toBe('Date indisponible');
    expect(orderText({})).toBe('');
    expect(orderText('Ville exemple')).toBe('Ville exemple');
  });
});
