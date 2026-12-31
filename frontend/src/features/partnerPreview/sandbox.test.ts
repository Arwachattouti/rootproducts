import { afterEach, describe, expect, it, vi } from 'vitest';
import { installPreviewTransport, isIsolatedPreview } from './sandbox';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('transport de l’aperçu isolé', () => {
  it('ne laisse pas passer les écritures ou les appels externes vers le réseau', async () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    const network = vi.fn(async () => new Response('réseau réel'));
    vi.stubGlobal('fetch', network);
    expect(isIsolatedPreview()).toBe(true);
    installPreviewTransport();

    const products = await fetch('/api/products');
    expect((await products.json()).data).toEqual([]);
    const featured = await fetch('/api/products/featured');
    expect((await featured.json()).data).toEqual([]);
    const catalogue = await fetch('/api/products/catalog/search?page=2&limit=10');
    expect(await catalogue.json()).toEqual({
      data: [], pagination: { page: 2, limit: 10, total: 0, pages: 0, hasNextPage: false, hasPreviousPage: true }, maxPrice: null,
    });
    const producers = await fetch('/api/producers');
    expect((await producers.json()).data).toEqual([]);
    const oldProduct = await fetch('/api/products/produit-apercu');
    expect(oldProduct.status).toBe(404);
    const write = await fetch('/api/messages', { method: 'POST', body: 'données fictives' });
    expect(write.status).toBe(403);
    const external = await fetch('https://example.invalid/donnees');
    expect(external.status).toBe(403);
    const unknown = await fetch('/api/unknown');
    expect(unknown.status).toBe(404);
    expect(network).not.toHaveBeenCalled();
  });
});
