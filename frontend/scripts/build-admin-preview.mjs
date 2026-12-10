#!/usr/bin/env node
/**
 * Fabrique un aperçu HTML autonome d'un écran du back-office.
 *
 *   node scripts/build-admin-preview.mjs "Codes promo" ../../docs/maquettes/codes-promo.html AdminCoupons
 *
 * Trois étapes, toutes locales :
 *  1. `esbuild` bundle `scripts/render-admin-preview.tsx` (qui monte la page
 *     avec des données fictives) puis Node sérialise le HTML ;
 *  2. `tailwindcss` compile la feuille de style de l'application ;
 *  3. les deux polices (Inter pour l'interface, Lora pour les titres) sont
 *     inlinées en base64 pour que le fichier s'ouvre hors ligne, sans CDN.
 *
 * L'aperçu est encadré deux fois (390 px et 1024 px de large) pour juger le
 * rendu mobile et tablette d'un seul coup d'œil.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [, , title = 'Aperçu back-office', output = '/tmp/preview.html', screen = 'AdminCoupons'] = process.argv;
const root = resolve(import.meta.dirname, '..');

const shim = `
const __map = new Map();
const __ls = { getItem: (k) => (__map.has(k) ? __map.get(k) : null), setItem: (k, v) => void __map.set(k, String(v)), removeItem: (k) => void __map.delete(k), clear: () => __map.clear() };
globalThis.localStorage = __ls;
globalThis.sessionStorage = __ls;
__ls.setItem('userInfo', JSON.stringify({ firstName: 'Amine', lastName: 'Ben Salah', role: 'admin' }));
globalThis.matchMedia = globalThis.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
`;

const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// 1 · rendu React → HTML
run('npx', [
  'esbuild',
  'scripts/render-admin-preview.tsx',
  '--bundle',
  '--platform=node',
  '--outfile=/tmp/admin-preview-render.cjs',
  '--loader:.css=empty',
  '--jsx=automatic',
  '--external:leaflet',
  `--banner:js=${shim}`,
]);
const body = execFileSync('node', ['/tmp/admin-preview-render.cjs', screen], {
  cwd: root,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
});

// 2 · Tailwind
writeFileSync('/tmp/admin-preview-tw.css', '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
run('npx', [
  'tailwindcss',
  '-c',
  'tailwind.config.js',
  '-i',
  '/tmp/admin-preview-tw.css',
  '-o',
  '/tmp/admin-preview-tw.out.css',
  '--content',
  'src/**/*.{ts,tsx}',
  '--minify',
]);

// 3 · polices inlinées
const fontsDir = resolve(root, 'node_modules');
const b64 = (path) => readFileSync(path).toString('base64');
/** Latin + latin-ext : le français a besoin des œ/Œ (cœur, Œuvre…). */
const FONTS = [
  ['Inter Variable', '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 400, 'latin', 'woff2-variations'],
  ['Inter Variable', '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2', 400, 'latin-ext', 'woff2-variations'],
  ['Lora', '@fontsource/lora/files/lora-latin-400-normal.woff2', 400, 'latin', 'woff2'],
  ['Lora', '@fontsource/lora/files/lora-latin-ext-400-normal.woff2', 400, 'latin-ext', 'woff2'],
  ['Lora', '@fontsource/lora/files/lora-latin-600-normal.woff2', 600, 'latin', 'woff2'],
  ['Lora', '@fontsource/lora/files/lora-latin-ext-600-normal.woff2', 600, 'latin-ext', 'woff2'],
];

const RANGES = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
};

const fontFace = FONTS.map(([family, path, weight, subset, format]) => {
  const data = b64(resolve(fontsDir, path));
  const range = RANGES[subset];
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight === 400 && family === 'Inter Variable' ? '100 900' : weight};font-display:swap;src:url(data:font/woff2;base64,${data}) format('${format}');unicode-range:${range};}`;
}).join('\n');

const tailwind = readFileSync('/tmp/admin-preview-tw.out.css', 'utf8');

const html = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} — maquette</title>
    <style>${fontFace}${tailwind}
      /* Cadre de présentation : l'app réelle occupe tout l'écran, ici on
         juxtapose un rendu mobile et un rendu tablette. */
      body{margin:0;background:#EDEEEF;font-family:'Inter Variable',ui-sans-serif,system-ui,sans-serif}
      .board{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;justify-content:center;padding:24px}
      .frame{background:#FAFAF9;border-radius:16px;overflow:hidden;box-shadow:0 1px 2px rgba(11,15,19,.06),0 24px 60px -32px rgba(11,15,19,.35)}
      .frame-label{font-size:10px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#6B747D;padding:12px 16px 0}
      .desktop{width:1024px}
      .mobile{width:390px}
    </style>
  </head>
  <body>
    <div class="board">
      <div class="frame desktop"><p class="frame-label">Tablette · 1024 px</p>${body}</div>
      <div class="frame mobile"><p class="frame-label">Téléphone · 390 px</p>${body}</div>
    </div>
  </body>
</html>`;

writeFileSync(output, html);
console.log(`${output} (${(html.length / 1024).toFixed(0)} Ko)`);
