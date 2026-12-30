/**
 * Chaîne de connexion : cookie, CSRF, forme de la réponse, accès admin.
 *
 * Ces tests couvrent les trois régressions qui empêchaient un administrateur
 * de se connecter ou d'atteindre /admin :
 *   1. cookie `secure` rejeté en http://localhost ;
 *   2. CSRF double-submit exigé sur un login qui n'a pas encore de session ;
 *   3. utilisateur renvoyé dans une enveloppe au lieu de l'objet attendu.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';

const ADMIN = {
    id: 'cd9cfdad-0143-4841-86fe-f676d08b0a9a',
    email: 'roothistory@roothistory.tn',
    firstName: 'ROOT',
    lastName: 'History',
    role: 'admin',
    isActive: true,
};

jest.mock('../db/supabaseRest', () => ({
    // Le middleware `protect` relit l'utilisateur par son id ; le login le lit par email.
    selectOne: jest.fn(async (_table: string, filter: any) => {
        if (filter?.email === ADMIN.email) return { ...ADMIN, _id: ADMIN.id, passwordHash: bcrypt.hashSync('RootHistory!2026', 10) };
        if (filter?.id === ADMIN.id) return { ...ADMIN, _id: ADMIN.id, lastLogin: null };
        return null;
    }),
    selectRows: jest.fn(async () => []),
    updateRows: jest.fn(async () => [{ ...ADMIN, _id: ADMIN.id, lastLogin: new Date().toISOString() }]),
    insertRow: jest.fn(async () => ({ ...ADMIN, _id: ADMIN.id })),
    deleteRows: jest.fn(async () => true),
    upsertRow: jest.fn(async () => ({})),
    healthCheck: jest.fn(async () => ({})),
}));

import { loginUser } from '../controllers/UserController';
import { csrfProtection, getCsrfToken } from '../middleware/CsrfMiddleware';
import { protect, admin } from '../middleware/AuthMiddleware';

const buildApp = () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api', csrfProtection);
    app.post('/api/users/login', loginUser);
    app.get('/api/orders/admin/dashboard/stats', protect, admin, (_req, res) => {
        res.status(200).json({ ok: true, role: (_req as any).user.role });
    });
    return app;
};

let jwtCookie = '';

beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret-auth-flow';
    process.env.NODE_ENV = 'test';
});

describe('connexion administrateur', () => {
    it('accepte un login sans jeton CSRF préalable et pose le cookie de session', async () => {
        const response = await request(buildApp())
            .post('/api/users/login')
            .send({ email: ADMIN.email, password: 'RootHistory!2026' });

        expect(response.status).toBe(200);
        const cookies = response.headers['set-cookie'] as unknown as string[];
        expect(cookies.some((cookie) => cookie.startsWith('jwt='))).toBe(true);
        // En test/local (http) le cookie ne doit pas être marqué Secure.
        expect(cookies.find((c) => c.startsWith('jwt='))).not.toMatch(/;\s*Secure/i);
        jwtCookie = cookies.find((c) => c.startsWith('jwt='))!.split(';')[0];
    });

    it('renvoie l’utilisateur directement (et non une enveloppe) avec son rôle', async () => {
        const response = await request(buildApp())
            .post('/api/users/login')
            .send({ email: ADMIN.email, password: 'RootHistory!2026' });

        expect(response.body.email).toBe(ADMIN.email);
        expect(response.body.role).toBe('admin');
        expect(response.body.passwordHash).toBeUndefined();
        expect(response.body.firstName).toBe('ROOT');
    });

    it('refuse un mauvais mot de passe', async () => {
        const response = await request(buildApp())
            .post('/api/users/login')
            .send({ email: ADMIN.email, password: 'MauvaisMotDePasse1!' });
        expect(response.status).toBe(401);
        expect(response.headers['set-cookie']).toBeUndefined();
    });
});

describe('jeton CSRF', () => {
    it('garde le même jeton entre requêtes concurrentes et ne le met pas en cache', async () => {
        const app = express();
        app.use(cookieParser());
        app.get('/api/csrf-token', getCsrfToken);
        const agent = request.agent(app);
        const first = await agent.get('/api/csrf-token');
        expect(first.body.csrfToken).toMatch(/^[0-9a-f]{64}$/);
        const [second, third] = await Promise.all([agent.get('/api/csrf-token'), agent.get('/api/csrf-token')]);
        expect(second.body.csrfToken).toBe(first.body.csrfToken);
        expect(third.body.csrfToken).toBe(first.body.csrfToken);
        expect(second.headers['cache-control']).toBe('no-store');
        expect(second.headers['set-cookie']).toBeUndefined();
    });

    it('remplace un cookie mal formé', async () => {
        const app = express();
        app.use(cookieParser());
        app.get('/api/csrf-token', getCsrfToken);
        const response = await request(app).get('/api/csrf-token').set('Cookie', 'csrf-token=incorrect');
        expect(response.body.csrfToken).toMatch(/^[0-9a-f]{64}$/);
        expect(response.headers['set-cookie']).toBeDefined();
    });
});

describe('accès au back-office', () => {
    it('autorise /api/orders/admin/* avec la session administrateur', async () => {
        const login = await request(buildApp())
            .post('/api/users/login')
            .send({ email: ADMIN.email, password: 'RootHistory!2026' });
        const cookie = (login.headers['set-cookie'] as unknown as string[])
            .find((c) => c.startsWith('jwt='))!.split(';')[0];

        const response = await request(buildApp())
            .get('/api/orders/admin/dashboard/stats')
            .set('Cookie', cookie);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ ok: true, role: 'admin' });
    });

    it('refuse l’accès sans session', async () => {
        const response = await request(buildApp()).get('/api/orders/admin/dashboard/stats');
        expect(response.status).toBe(401);
    });

    it('exige toujours le jeton CSRF sur une requête authentifiée', async () => {
        const login = await request(buildApp())
            .post('/api/users/login')
            .send({ email: ADMIN.email, password: 'RootHistory!2026' });
        const cookie = (login.headers['set-cookie'] as unknown as string[])
            .find((c) => c.startsWith('jwt='))!.split(';')[0];

        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api', csrfProtection);
        app.put('/api/orders/abc/status', protect, admin, (_req, res) => { res.status(200).json({ ok: true }); });

        const response = await request(app)
            .put('/api/orders/abc/status')
            .set('Cookie', cookie)
            .send({ status: 'shipped' });

        expect(response.status).toBe(403);
        expect(response.body.code).toMatch(/CSRF/);
    });
});
