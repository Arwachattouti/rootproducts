// @vitest-environment node
import { resolve } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { describe, expect, it } from 'vitest';

describe('serveur local de l’aperçu isolé', () => {
  it('désactive les proxys et refuse les accès directs avant de servir le site', async () => {
    const previous = process.env.VITE_ISOLATED_PREVIEW;
    process.env.VITE_ISOLATED_PREVIEW = 'true';
    let server: ViteDevServer | undefined;
    try {
      server = await createServer({
        configFile: resolve(process.cwd(), 'vite.config.ts'),
        logLevel: 'silent',
        server: { host: '127.0.0.1', port: 5174, strictPort: false, hmr: false },
      });
      await server.listen();
      const address = server.httpServer?.address();
      if (!address || typeof address === 'string') throw new Error('Le serveur de test n’a pas démarré.');
      const origin = `http://127.0.0.1:${address.port}`;
      expect(server.config.server.proxy).toBeUndefined();

      const page = await fetch(`${origin}/partenaires`);
      expect(page.status).toBe(200);
      expect(page.headers.get('x-robots-tag')).toContain('noindex');
      expect(page.headers.get('content-security-policy')).toContain("form-action 'none'");
      expect(page.headers.get('content-security-policy')).toContain("img-src 'self' data: blob:");

      for (const [method, path] of [
        ['GET', '/api/products'], ['POST', '/api/messages'], ['POST', '/api/orders'],
        ['POST', '/api/analytics/visit'], ['POST', '/api/newsletter'], ['GET', '/uploads/document.pdf'],
      ]) {
        const response = await fetch(`${origin}${path}`, { method });
        expect(response.status, `${method} ${path}`).toBe(503);
        expect((await response.json()).code).toBe('ISOLATED_PREVIEW');
      }
    } finally {
      await server?.close();
      if (previous === undefined) delete process.env.VITE_ISOLATED_PREVIEW;
      else process.env.VITE_ISOLATED_PREVIEW = previous;
    }
  }, 20000);
});
