import { describe, expect, it } from 'vitest';
import { formatOrderReference } from './orderReference';

describe('référence de commande', () => {
  it('utilise le numéro stable, et distingue les démonstrations', () => {
    expect(formatOrderReference(1)).toBe('Commande n°1');
    expect(formatOrderReference('42')).toBe('Commande n°42');
    expect(formatOrderReference(null, true)).toBe('Commande de démonstration');
  });

  it('ne remplace jamais un numéro absent par un UUID ou une valeur invalide', () => {
    for (const value of [undefined, null, 0, -1, 1.2, 'uuid', '1e3', NaN]) {
      expect(formatOrderReference(value)).toBe('Commande');
    }
  });
});
