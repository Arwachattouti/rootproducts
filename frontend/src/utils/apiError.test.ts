import { describe, expect, it } from 'vitest';
import { getApiErrorMessage } from './apiError';

describe('messages d’erreur API', () => {
  it('retourne les messages textuels des erreurs réseau et de l’API', () => {
    expect(getApiErrorMessage(new Error('Réseau indisponible'), 'Réessayez')).toBe('Réseau indisponible');
    expect(getApiErrorMessage({ data: { message: 'Erreur exemple' } }, 'Réessayez')).toBe('Erreur exemple');
  });
  it('n’affiche pas des objets ou des messages absents', () => {
    for (const error of [null, undefined, 'erreur', { data: { message: {} } }, { data: { message: '' } }]) {
      expect(getApiErrorMessage(error, 'Réessayez')).toBe('Réessayez');
    }
  });
});
