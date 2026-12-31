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
    expect((await products.json()).data[0].isDemo).toBe(true);
    const write = await fetch('/api/messages', { method: 'POST', body: 'données fictives' });
    expect(write.status).toBe(403);
    const external = await fetch('https://example.invalid/donnees');
    expect(external.status).toBe(403);
    const unknown = await fetch('/api/unknown');
    expect(unknown.status).toBe(404);
    expect(network).not.toHaveBeenCalled();
  });
});
