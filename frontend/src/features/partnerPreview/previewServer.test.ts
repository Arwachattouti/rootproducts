// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer, preview, type PreviewServer, type ViteDevServer } from 'vite';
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

  it('bloque aussi les accès directs sur le serveur du build sans exceptions HMR', async () => {
    const previous = process.env.VITE_ISOLATED_PREVIEW;
    process.env.VITE_ISOLATED_PREVIEW = 'true';
    const outDir = await mkdtemp(join(tmpdir(), 'root-isolated-preview-'));
    let server: PreviewServer | undefined;
    try {
      await writeFile(join(outDir, 'index.html'), '<!doctype html><html><body>Aperçu</body></html>');
      server = await preview({
        configFile: resolve(process.cwd(), 'vite.config.ts'),
        logLevel: 'silent',
        build: { outDir },
        preview: { host: '127.0.0.1', port: 0, strictPort: false },
      });
      const address = server.httpServer.address();
      if (!address || typeof address === 'string') throw new Error('Le serveur d’aperçu n’a pas démarré.');
      const origin = `http://127.0.0.1:${address.port}`;
      const page = await fetch(`${origin}/partenaires`);
      expect(page.status).toBe(200);
      const csp = page.headers.get('content-security-policy');
      expect(csp).toContain("connect-src 'self'");
      expect(csp).not.toMatch(/unsafe-eval|wss?:\/\//);
      expect(page.headers.get('x-robots-tag')).toContain('noindex');

      for (const [method, path] of [
        ['GET', '/api/products'], ['POST', '/api/orders'], ['GET', '/uploads/document.pdf'],
        ['GET', '/robots.txt'], ['GET', '/sitemap.xml'],
      ]) {
        const response = await fetch(`${origin}${path}`, { method });
        expect(response.status, `${method} ${path}`).toBe(503);
        expect((await response.json()).code).toBe('ISOLATED_PREVIEW');
      }
    } finally {
      if (server) {
        if ('closeAllConnections' in server.httpServer && typeof server.httpServer.closeAllConnections === 'function') {
          server.httpServer.closeAllConnections();
        }
        await new Promise<void>((resolveClose, rejectClose) => server!.httpServer.close((error) => error ? rejectClose(error) : resolveClose()));
      }
      await rm(outDir, { recursive: true, force: true });
      if (previous === undefined) delete process.env.VITE_ISOLATED_PREVIEW;
      else process.env.VITE_ISOLATED_PREVIEW = previous;
    }
  }, 20000);
});
