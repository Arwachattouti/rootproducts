/**
 * P0-1 : l'inscription ne collectait aucun téléphone, alors que
 * `orders.customer_phone` était rempli depuis le compte. Résultat constaté en
 * base : une commande payée à la livraison sans numéro joignable.
 *
 * Le téléphone est désormais obligatoire à l'inscription, normalisé sous la
 * forme stockée (`216XXXXXXXX`), et la même règle s'applique au profil.
 */

import { describe, it, expect } from '@jest/globals';
import { validateRegister, validateUpdateProfile } from '../validations/UserValidation';

const base = {
  firstName: 'Ahmed',
  lastName: 'Ben Salem',
  email: 'ahmed@example.tn',
  password: 'MotDePasse!2026',
};

describe('inscription : téléphone obligatoire', () => {
  it('accepte et normalise un numéro saisi avec des espaces', () => {
    const result = validateRegister({ ...base, phone: '98 123 456' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.phone).toBe('21698123456');
  });

  it('normalise les formes +216 et 0', () => {
    for (const phone of ['+216 98 123 456', '21698123456', '098123456']) {
      const result = validateRegister({ ...base, phone });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.phone).toBe('21698123456');
    }
  });

  it('refuse une inscription sans téléphone', () => {
    expect(validateRegister(base).success).toBe(false);
  });

  it('refuse un numéro invalide', () => {
    for (const phone of ['', '12345', '01 23 45 67', '98 12 34 56 78']) {
      expect(validateRegister({ ...base, phone }).success).toBe(false);
    }
  });
});

describe('profil : téléphone facultatif mais validé', () => {
  it('accepte un profil sans téléphone', () => {
    expect(validateUpdateProfile({ firstName: 'Ahmed' }).success).toBe(true);
  });

  it('normalise un numéro valide', () => {
    const result = validateUpdateProfile({ phone: '98 765 432' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.phone).toBe('21698765432');
  });

  it('refuse un numéro invalide', () => {
    expect(validateUpdateProfile({ phone: '12345' }).success).toBe(false);
  });
});
