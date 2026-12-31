// @vitest-environment node
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createServer, type ViteDevServer } from 'vite';
import { describe, expect, it } from 'vitest';
import { previewCsp } from './previewPolicy';

const createdElements = (html: string, hostname: string) => {
  const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (match) => match[1]);
  const bootstrap = scripts.find((script) => script.includes('Content-Security-Policy'));
  if (!bootstrap) throw new Error('Politique HTML de prévisualisation absente.');
  const elements: Array<Record<string, string>> = [];
  const document = {
    createElement: () => ({}),
    head: { appendChild: (element: Record<string, string>) => elements.push(element) },
  };
  runInNewContext(bootstrap, { location: { hostname }, document });
  return elements;
};

const buildServer = () => createServer({
  configFile: resolve(process.cwd(), 'vite.config.ts'),
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false },
});
const renderIndex = (server: ViteDevServer) => server.transformIndexHtml('/partenaires', '<!doctype html><html><head></head><body></body></html>');

describe('configuration HTML de l’aperçu', () => {
  it('active le mode isolé et sa politique même sur un domaine personnalisé Vercel Preview', async () => {
    const previousVercel = process.env.VERCEL_ENV;
    const previousPreview = process.env.VITE_ISOLATED_PREVIEW;
    process.env.VERCEL_ENV = 'preview';
    delete process.env.VITE_ISOLATED_PREVIEW;
    let server: ViteDevServer | undefined;
    try {
      server = await buildServer();
      expect(server.config.define?.['import.meta.env.VITE_ISOLATED_PREVIEW']).toBe('"true"');
      expect(server.config.server.proxy).toBeUndefined();
      const html = await renderIndex(server);
      // Les robots ne doivent pas dépendre de l'exécution du bootstrap JS.
      expect(html).toMatch(/<meta\s+name="robots"\s+content="noindex, nofollow"/);
      expect(html).toMatch(/<meta\s+http-equiv="Content-Security-Policy"/);
      const elements = createdElements(html, 'apercu.example.test');
      expect(elements.find((element) => element.httpEquiv === 'Content-Security-Policy')?.content).toContain("form-action 'none'");
      expect(elements.find((element) => element.name === 'robots')?.content).toBe('noindex, nofollow');
    } finally {
      await server?.close();
      if (previousVercel === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = previousVercel;
      if (previousPreview === undefined) delete process.env.VITE_ISOLATED_PREVIEW;
      else process.env.VITE_ISOLATED_PREVIEW = previousPreview;
    }
  }, 20000);

  it('protège les hôtes preview Vercel sans affecter le domaine de production', async () => {
    const previousVercel = process.env.VERCEL_ENV;
    const previousPreview = process.env.VITE_ISOLATED_PREVIEW;
    delete process.env.VERCEL_ENV;
    delete process.env.VITE_ISOLATED_PREVIEW;
    let server: ViteDevServer | undefined;
    try {
      server = await buildServer();
      expect(server.config.define?.['import.meta.env.VITE_ISOLATED_PREVIEW']).toBeUndefined();
      const html = await renderIndex(server);
      expect(html).not.toMatch(/<meta\s+name="robots"\s+content="noindex/);
      expect(createdElements(html, 'rootproducts-git-demo.vercel.app').length).toBe(2);
      expect(createdElements(html, 'rootproducts.vercel.app').length).toBe(0);
      expect(createdElements(html, 'www.exemple.test').length).toBe(0);
    } finally {
      await server?.close();
      if (previousVercel === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = previousVercel;
      if (previousPreview === undefined) delete process.env.VITE_ISOLATED_PREVIEW;
      else process.env.VITE_ISOLATED_PREVIEW = previousPreview;
    }
  }, 20000);

  it('ne permet pas de connexion externe dans la CSP des builds distants', () => {
    expect(previewCsp).toContain("connect-src 'self'");
    expect(previewCsp).not.toMatch(/wss?:\/\//);
    expect(previewCsp).toContain("form-action 'none'");
  });
});
