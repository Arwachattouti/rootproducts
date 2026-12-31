import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService } from './apiService';

const NativeRequest = globalThis.Request;
let store: ReturnType<typeof createStore>;
const createStore = () => configureStore({
  reducer: { [apiService.reducerPath]: apiService.reducer },
  middleware: (defaults) => defaults().concat(apiService.middleware),
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});

beforeEach(() => {
  vi.stubGlobal('Request', class extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
    }
  });
  store = createStore();
});
afterEach(() => { store.dispatch(apiService.util.resetApiState()); vi.unstubAllGlobals(); });

describe('transport de la demande newsletter', () => {
  it('prépare la protection CSRF avant l’envoi, y compris avec une session', async () => {
    const calls: { path: string; method: string; header: string | null; body: unknown }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const url = new URL(req.url);
      calls.push({ path: url.pathname, method: req.method, header: req.headers.get('x-csrf-token'),
        body: req.method === 'POST' ? await req.clone().json() : null });
      if (url.pathname === '/api/csrf-token') return json({ csrfToken: 'exemple-jeton' });
      if (url.pathname === '/api/newsletter') return json({ success: true, message: 'Demande reçue.' }, 201);
      return json({ message: 'Introuvable' }, 404);
    }));
    const result = await store.dispatch(apiService.endpoints.requestNewsletterInfo.initiate({
      email: 'exemple@example.test', website: '', consentToContact: true,
    }));
    expect('data' in result && result.data?.success).toBe(true);
    expect(calls).toEqual([
      { path: '/api/csrf-token', method: 'GET', header: null, body: null },
      { path: '/api/newsletter', method: 'POST', header: 'exemple-jeton', body: {
        email: 'exemple@example.test', website: '', consentToContact: true,
      } },
    ]);
  });
});
