import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

jest.mock('../db/supabaseRest', () => ({
  updateRows: jest.fn(),
  selectOne: jest.fn(),
  selectRows: jest.fn(),
  insertRow: jest.fn(),
  deleteRows: jest.fn(),
}));

import { updateUserProfile } from '../controllers/UserController';
import type { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { updateRows } from '../db/supabaseRest';

const user = {
  _id: 'exemple-compte',
  email: 'exemple@example.test',
  firstName: 'Exemple',
  lastName: 'Démo',
  address: { street: 'Rue exemple', city: 'Ville exemple', postalCode: '1234', extra: 'à conserver' },
};
const updates = jest.mocked(updateRows);
const app = express();
app.use(express.json());
// On teste ici le contrôleur ; le middleware protect est couvert séparément.
app.put('/api/users/profile', (req, _res, next) => {
  (req as AuthenticatedRequest).user = user;
  next();
}, updateUserProfile);

beforeEach(() => {
  updates.mockReset();
  updates.mockResolvedValue([{ ...user, passwordHash: 'hash-exemple', resetPasswordTokenHash: 'jeton-exemple' }]);
});

describe('protection du profil', () => {
  it('refuse un nouveau mot de passe et ne modifie aucun autre champ associé', async () => {
    const response = await request(app).put('/api/users/profile')
      .send({ firstName: 'Nouveau', password: 'Exemple!123' }).expect(400);
    expect(response.body.code).toBe('PASSWORD_CHANGE_UNAVAILABLE');
    expect(updates).not.toHaveBeenCalled();
  });

  it('refuse un changement d’adresse e-mail sans écriture partielle', async () => {
    const response = await request(app).put('/api/users/profile')
      .send({ email: 'autre-exemple@example.test', firstName: 'Nouveau' }).expect(400);
    expect(response.body.code).toBe('EMAIL_CHANGE_UNAVAILABLE');
    expect(updates).not.toHaveBeenCalled();
  });

  it('accepte un ancien formulaire avec e-mail inchangé et mot de passe vide sans les réécrire', async () => {
    const response = await request(app).put('/api/users/profile')
      .send({ email: 'EXEMPLE@example.test', password: '', firstName: 'Nouveau' }).expect(200);
    expect(updates).toHaveBeenCalledWith('app_users', { id: 'exemple-compte' }, { firstName: 'Nouveau' });
    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.resetPasswordTokenHash).toBeUndefined();
  });

  it('ne lance pas une écriture vide pour les champs inchangés', async () => {
    await request(app).put('/api/users/profile')
      .send({ email: user.email, password: '' }).expect(200);
    expect(updates).not.toHaveBeenCalled();
  });

  it.each([
    { address: { postalCode: '12' } },
    { address: { city: 'X' } },
    { address: { street: 'Ab' } },
    { address: { street: 'Rue exemple', inconnu: 'exemple' } },
    { passwordHash: 'exemple-non-autorisé' },
  ])('refuse les données invalides sans écriture : %p', async (body) => {
    await request(app).put('/api/users/profile').send(body).expect(400);
    expect(updates).not.toHaveBeenCalled();
  });

  it('autorise un effacement explicite en conservant les autres champs enregistrés', async () => {
    await request(app).put('/api/users/profile').send({ address: { street: '' } }).expect(200);
    expect(updates).toHaveBeenCalledWith('app_users', { id: 'exemple-compte' }, {
      address: { ...user.address, street: '' },
    });
  });

  it('ne signale pas un succès si le compte disparaît avant la mise à jour', async () => {
    updates.mockResolvedValueOnce([]);
    await request(app).put('/api/users/profile').send({ firstName: 'Nouveau' }).expect(404);
  });
});
