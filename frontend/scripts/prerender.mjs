#!/usr/bin/env node
/**
 * P1-23 (audit Phase 1) — aperçus de partage et pré-rendu des pages publiques.
 *
 * Constat : le site est une SPA. Les balises Open Graph sont posées par
 * react-helmet-async APRÈS le chargement du JavaScript ; les robots sociaux
 * (Facebook, WhatsApp, X) ne l'exécutent pas et ne lisaient donc que l'index.
 * Résultat : aucun partage de produit n'avait de titre ni d'image.
 *
 * Ce script, exécuté APRÈS `vite build` (`prebuild` prod ou `npm run prerender`),
 * écrit pour chaque route publique un `index.html` statique portant les bonnes
 * balises dans `dist/<route>/index.html` :
 *  - pages fixes : /, /products, /carte, /producteurs, /ateliers, /blog, /about,
 *    /contact, /mentions-legales, /cgv, /confidentialite ;
 *  - fiches produits et articles : une page par entrée si l'API répond.
 *
 * Principes :
 *  - le HTML de l'application n'est pas réécrit : on ne fait qu'ajouter des
 *    balises `<meta>` dans le `<head>` de la page générée ;
 *  - une route dont les données sont indisponibles (API non démarrée, réseau)
 *    n'est PAS générée : le site retombe alors sur le comportement SPA actuel,
 *    jamais sur une page vide ;
 *  - le script n'invente aucun contenu : titre, description et image viennent
 *    de l'API.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const distDir = join(here, '..', 'dist');
const siteUrl = (process.env.VITE_SITE_URL || 'https://www.roothistory.tn').replace(/\/$/, '');
const apiBase = (process.env.PRERENDER_API_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, '');

const BRAND = 'ROOT history';

const STATIC_ROUTES = [
  { path: '/', title: `${BRAND} | Produits du terroir tunisien`, description: 'Découvrez des produits du terroir tunisien proposés par ROOT history et des producteurs locaux.', priority: '1.0' },
  { path: '/products', title: `Boutique | ${BRAND}`, description: 'Épices, huiles et miels, douceurs, céréales, plantes et fruits secs sélectionnés chez des producteurs tunisiens.', priority: '0.9' },
  { path: '/carte', title: `Nos origines | ${BRAND}`, description: 'Les régions de Tunisie d’où viennent les produits ROOT history.', priority: '0.7' },
  { path: '/producteurs', title: `Producteurs partenaires | ${BRAND}`, description: 'Les producteurs qui cultivent et transforment les produits ROOT history.', priority: '0.7' },
  { path: '/ateliers', title: `Ateliers | ${BRAND}`, description: 'Ateliers et rencontres autour des produits du terroir tunisien.', priority: '0.7' },
  { path: '/blog', title: `Journal | ${BRAND}`, description: 'Cuisine, culture et savoir-faire autour du terroir tunisien.', priority: '0.7' },
  { path: '/about', title: `Notre histoire | ${BRAND}`, description: 'La démarche de ROOT history et ses liens avec les producteurs.', priority: '0.6' },
  { path: '/contact', title: `Contact | ${BRAND}`, description: 'Écrire à ROOT history.', priority: '0.6' },
];

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** Remplace (ou ajoute) les balises d'aperçu dans le `<head>`. */
const withMeta = (html, { title, description, url, image, type = 'website', structuredData }) => {
  let head = html;
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="${escapeHtml(type)}" />`,
    `<meta property="og:site_name" content="${BRAND}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:locale" content="fr_TN" />`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : '',
    structuredData ? jsonLd(structuredData) : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  // `index.html` porte déjà un <title> et une description : on les remplace.
  head = head
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/i, '');
  head = head.replace('</head>', `    ${tags}\n  </head>`);
  return head;
};

const fetchJson = async (path) => {
  const response = await fetch(`${apiBase}${path}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`${path} → HTTP ${response.status}`);
  const payload = await response.json();
  return payload?.data ?? payload;
};

const cloudinaryThumb = (url) => {
  if (typeof url !== 'string' || !url.includes('res.cloudinary.com')) return url || '';
  const marker = '/upload/';
  const index = url.indexOf(marker);
  if (index === -1) return url;
  return `${url.slice(0, index + marker.length)}f_auto,q_auto,w_1200/${url.slice(index + marker.length)}`;
};

const writeRoute = async (baseHtml, route) => {
  const target =
    route.path === '/'
      ? join(distDir, 'index.html')
      : join(distDir, route.path.replace(/^\//, ''), 'index.html');
  // `/` est un fichier, pas un dossier : on ne crée le dossier que pour les
  // routes imbriquées.
  if (route.path !== '/') await mkdir(dirname(target), { recursive: true });
  await writeFile(target, withMeta(baseHtml, route), 'utf8');
  return target;
};

const main = async () => {
  let baseHtml;
  try {
    baseHtml = await readFile(join(distDir, 'index.html'), 'utf8');
  } catch {
    console.error('[prerender] dist/index.html introuvable : lancez `vite build` d’abord.');
    process.exit(1);
  }

  const routes = STATIC_ROUTES.map((route) => ({
    ...route,
    url: `${siteUrl}${route.path}`,
    type: 'website',
  }));

  let productCount = 0;
  let articleCount = 0;
  let apiAvailable = true;

  try {
    const products = await fetchJson('/products');
    const list = Array.isArray(products) ? products : [];
    for (const product of list) {
      const key = product.slug || product._id;
      if (!key || !product.name) continue;
      const image = cloudinaryThumb(Array.isArray(product.images) ? product.images[0] : product.images);
      routes.push({
        path: `/product/${key}`,
        title: `${product.name} | ${BRAND}`,
        description: String(product.description || '').slice(0, 300) || `${product.name}, produit du terroir tunisien proposé par ${BRAND}.`,
        url: `${siteUrl}/product/${key}`,
        image,
        type: 'product',
        structuredData: {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: String(product.description || '').slice(0, 300),
          image: image ? [image] : undefined,
          brand: { '@type': 'Brand', name: product.brand || BRAND },
          offers: {
            '@type': 'Offer',
            url: `${siteUrl}/product/${key}`,
            priceCurrency: 'TND',
            price: Number(product.price || 0),
            availability: Number(product.countInStock || 0) > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          },
        },
      });
      productCount += 1;
    }
  } catch (error) {
    apiAvailable = false;
    console.warn(`[prerender] produits indisponibles (${error.message}) : pages statiques seulement.`);
  }

  if (apiAvailable) {
    try {
      const articles = await fetchJson('/blogs');
      const list = Array.isArray(articles) ? articles : [];
      for (const article of list) {
        const key = article.slug || article._id;
        if (!key || !article.title) continue;
        routes.push({
          path: `/blog/${key}`,
          title: `${article.title} | ${BRAND}`,
          description: String(article.excerpt || '').slice(0, 300),
          url: `${siteUrl}/blog/${key}`,
          image: cloudinaryThumb(article.image),
          type: 'article',
        });
        articleCount += 1;
      }
    } catch (error) {
      console.warn(`[prerender] articles indisponibles (${error.message}) : ignorés.`);
    }
  }

  let written = 0;
  for (const route of routes) {
    await writeRoute(baseHtml, route);
    written += 1;
  }

  console.log(
    `[prerender] ${written} pages générées (${productCount} produits, ${articleCount} articles, ${
      apiAvailable ? 'API joignable' : 'API indisponible'
    }).`,
  );
  console.log('[prerender] Rappel : chaque page embarque la même application ; seules les balises d’aperçu diffèrent.');
};

main().catch((error) => {
  console.error('[prerender] échec :', error);
  process.exit(1);
});
