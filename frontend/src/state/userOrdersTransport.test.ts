import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService } from './apiService';

const NativeRequest = globalThis.Request;
let response: Response;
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
  vi.stubGlobal('fetch', vi.fn(async () => response.clone()));
  store = createStore();
});
afterEach(() => { store.dispatch(apiService.util.resetApiState()); vi.unstubAllGlobals(); });

describe('transport de l’historique des commandes', () => {
  it('accepte une réponse paginée réelle et une liste vide explicite', async () => {
    response = json({ data: [], pagination: { page: 1, total: 0 } });
    const result = await store.dispatch(apiService.endpoints.getUserOrders.initiate());
    expect(result.status).toBe('fulfilled');
    expect(result.data).toEqual([]);
  });

  it('accepte également le contrat historique sous forme de tableau', async () => {
    response = json([{ _id: 'exemple-commande', items: [], status: 'pending' }]);
    const result = await store.dispatch(apiService.endpoints.getUserOrders.initiate());
    expect(result.status).toBe('fulfilled');
    expect(result.data?.[0]._id).toBe('exemple-commande');
  });

  it.each([{ autre: [] }, { data: null }, null, { data: [null] }, { data: [{}] }, { data: [{ _id: '  ' }] }, { success: false, data: [] }])('ne transforme pas une réponse malformée en historique vide : %p', async (body) => {
    response = json(body);
    const result = await store.dispatch(apiService.endpoints.getUserOrders.initiate());
    expect(result.status).toBe('rejected');
    expect(result.data).toBeUndefined();
    expect(result.error).toMatchObject({ status: 'CUSTOM_ERROR' });
  });

  it('conserve une erreur réseau ou serveur au lieu de prétendre que la liste est vide', async () => {
    response = json({ message: 'Service indisponible' }, 503);
    const result = await store.dispatch(apiService.endpoints.getUserOrders.initiate());
    expect(result.status).toBe('rejected');
    expect(result.data).toBeUndefined();
    expect(result.error).toMatchObject({ status: 503 });
  });
});
