import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { previewCsp, previewDevCsp } from './src/features/partnerPreview/previewPolicy';

/**
 * L'aperçu local ne démarre aucun backend et ne relaie aucune requête sensible.
 * Le navigateur reçoit aussi une CSP qui limite les ressources externes aux
 * photos publiques autorisées et bloque les formulaires natifs ; le transport
 * fictif n'est qu'une défense supplémentaire.
 */
const blockIsolatedPaths: Connect.NextHandleFunction = (request, response, next) => {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url || '/', 'http://preview.invalid').pathname);
  } catch {
    response.statusCode = 400;
    response.end();
    return;
  }
  if (/^\/(?:api|uploads)(?:\/|$)/i.test(pathname) || /^\/(?:sitemap\.xml|robots\.txt)$/i.test(pathname)) {
    response.statusCode = 503;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(JSON.stringify({ code: 'ISOLATED_PREVIEW', message: 'Aucun backend connecté à cet aperçu.' }));
    return;
  }
  next();
};

const isolatePreviewApi = (): Plugin => ({
  name: 'isolate-preview-api',
  configureServer(server) {
    server.middlewares.use(blockIsolatedPaths);
  },
  configurePreviewServer(server) {
    server.middlewares.use(blockIsolatedPaths);
  },
});

export default defineConfig(({ mode, command }) => {
  // Inclut aussi les fichiers .env Vite : le proxy ne doit jamais rester actif
  // lorsque le frontend croit être en mode isolé.
  const isolatedPreview = process.env.VERCEL_ENV === 'preview' || loadEnv(mode, process.cwd(), 'VITE_').VITE_ISOLATED_PREVIEW === 'true';
  const effectiveCsp = command === 'serve' ? previewDevCsp : previewCsp;
  // Défense dès le chargement HTML, y compris si les variables système Vercel
  // ne sont pas exposées : la production existante n'est pas affectée.
  const previewHtmlPolicy = (): Plugin => ({
    name: 'preview-html-policy',
    transformIndexHtml: () => [
      // Le HTML de Preview reste protégé même si le robot ou le navigateur
      // n'exécute pas JavaScript. L'en-tête local complète cette défense.
      ...(isolatedPreview ? [
        { tag: 'meta', injectTo: 'head-prepend' as const, attrs: { name: 'robots', content: 'noindex, nofollow' } },
        { tag: 'meta', injectTo: 'head-prepend' as const, attrs: { 'http-equiv': 'Content-Security-Policy', content: effectiveCsp } },
      ] : []),
      {
      tag: 'script',
      injectTo: 'head' as const,
      children: `(() => {
        const host = location.hostname.toLowerCase();
        if (${JSON.stringify(isolatedPreview)} || (host.endsWith('.vercel.app') && host !== 'rootproducts.vercel.app')) {
          const meta = document.createElement('meta');
          meta.httpEquiv = 'Content-Security-Policy';
          meta.content = ${JSON.stringify(effectiveCsp)};
          document.head.appendChild(meta);
          const robots = document.createElement('meta');
          robots.name = 'robots';
          robots.content = 'noindex, nofollow';
          document.head.appendChild(robots);
        }
      })();`,
    }],
  });
  return {
    // Les builds Vercel de branche restent simulés même sur un domaine d'aperçu personnalisé.
    define: isolatedPreview ? { 'import.meta.env.VITE_ISOLATED_PREVIEW': JSON.stringify('true') } : undefined,
    plugins: [previewHtmlPolicy(), react(), ...(isolatedPreview ? [isolatePreviewApi()] : [])],
    server: {
      // Autorise les hôtes du proxy de prévisualisation Arena.
      host: '0.0.0.0',
      port: 5173,
      allowedHosts: ['.e2b.app'],
      headers: isolatedPreview ? { 'Content-Security-Policy': previewDevCsp, 'X-Robots-Tag': 'noindex, nofollow' } : undefined,
      // Ne jamais ouvrir de proxy vers un backend en mode simulation.
      proxy: isolatedPreview ? undefined : {
        '/api': {
          target: 'http://127.0.0.1:5000',
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://127.0.0.1:5000',
          changeOrigin: true,
        },
      },
    },
    // Le build servi par « vite preview » n'a pas besoin des exceptions HMR.
    preview: {
      headers: isolatedPreview ? { 'Content-Security-Policy': previewCsp, 'X-Robots-Tag': 'noindex, nofollow' } : undefined,
    },
    assetsInclude: ['**/*.JPG'],
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
    build: {
      sourcemap: false,
      minify: 'terser',
      terserOptions: {
        compress: {
          drop_console: true,
          drop_debugger: true,
        },
        format: {
          comments: false,
        },
      },
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom', '@reduxjs/toolkit'],
            ui: ['lucide-react', 'framer-motion'],
          },
        },
      },
    },
  };
});
