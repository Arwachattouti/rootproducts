import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

jest.mock('../db/supabaseRest', () => ({ selectRows: jest.fn(), insertRow: jest.fn() }));
jest.mock('../utils/logger', () => ({ logger: { info: jest.fn(), error: jest.fn() } }));

import { subscribeNewsletter } from '../controllers/NewsletterController';
import { insertRow, selectRows } from '../db/supabaseRest';

const app = express();
app.use(express.json());
app.post('/api/newsletter', subscribeNewsletter);
const select = jest.mocked(selectRows);
const insert = jest.mocked(insertRow);

beforeEach(() => {
  select.mockReset().mockResolvedValue([]);
  insert.mockReset().mockResolvedValue({ _id: 'exemple-demande' });
});

describe('demande d’information newsletter', () => {
  it('enregistre une demande de contact sans annoncer un abonnement', async () => {
    const response = await request(app).post('/api/newsletter')
      .send({ email: ' EXEMPLE@example.test ', consentToContact: true }).expect(201);
    expect(select).toHaveBeenCalledWith('contact_messages', expect.objectContaining({
      filters: { email: 'exemple@example.test', subject: 'Newsletter' },
    }));
    expect(insert).toHaveBeenCalledWith('contact_messages', expect.objectContaining({
      email: 'exemple@example.test',
      message: expect.stringMatching(/Accord de contact indiqué.*aucun abonnement confirmé/i),
    }));
    expect(response.body.message).toMatch(/Aucun abonnement.*confirmé/i);
  });

  it('accepte l’ancien contrat sans présumer un accord de contact', async () => {
    await request(app).post('/api/newsletter').send({ email: 'exemple@example.test' }).expect(201);
    expect(insert).toHaveBeenCalledWith('contact_messages', expect.objectContaining({
      message: expect.stringMatching(/Accord de contact non renseigné/i),
    }));
  });

  it('ne présente pas une ancienne demande comme une inscription et ne l’écrase pas', async () => {
    select.mockResolvedValueOnce([{ _id: 'exemple-existant' }]);
    const response = await request(app).post('/api/newsletter')
      .send({ email: 'exemple@example.test', consentToContact: true }).expect(200);
    expect(response.body.message).toMatch(/déjà été reçue.*Aucun abonnement/i);
    expect(insert).not.toHaveBeenCalled();
  });

  it('refuse les données invalides sans écrire', async () => {
    await request(app).post('/api/newsletter').send({ email: 'invalide', consentToContact: true }).expect(400);
    await request(app).post('/api/newsletter').send({ email: 'exemple@example.test', consentToContact: false }).expect(400);
    expect(select).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('ignore le piège anti-bot sans lecture ni écriture', async () => {
    await request(app).post('/api/newsletter')
      .send({ email: 'exemple@example.test', website: 'exemple', consentToContact: true }).expect(202);
    expect(select).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it('signale un échec de stockage sans annoncer de demande reçue', async () => {
    insert.mockRejectedValueOnce(new Error('erreur fictive'));
    const response = await request(app).post('/api/newsletter')
      .send({ email: 'exemple@example.test', consentToContact: true }).expect(500);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/Impossible d’enregistrer/);
  });
});
