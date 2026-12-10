import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Cohérence visuelle du back-office.
 *
 * Le back-office mélangeait deux langages graphiques : les écrans de référence
 * (tableau de bord, clients) en gris/blanc, et une palette terre/vert
 * (`#4B2E05`, `#357A32`, `font-seasons`) propre aux autres écrans. Résultat :
 * deux barres latérales visuellement différentes selon la page.
 *
 * Ces tests figent l'harmonisation :
 *  1. aucune palette locale (terre/vert) ne doit réapparaître ;
 *  2. les écrans doivent passer par les primitives communes (`components/admin/ui`) ;
 *  3. la couleur est réservée aux statuts et alertes ;
 *  4. chaque écran du menu est atteignable et rend les mêmes blocs de structure.
 *
 * Aucun navigateur n'est disponible dans cet environnement : ces contrôles
 * portent sur la source, pas sur un rendu calculé.
 */

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const page = (name: string) => read(`src/pages/admin/${name}.tsx`);

const ROUTED_SCREENS = [
  'AdminOrders',
  'AdminReturns',
  'AdminInventory',
  'AdminAnalytics',
  'AdminCustomers',
  'AdminCRM',
  'AdminBlog',
  'AdminCoupons',
  'AdminProducts',
  'AdminProducers',
  'AdminWorkshops',
  'AdminSettings',
  'UnifiedDashboard',
];

describe('palette : un seul langage graphique', () => {
  it.each(ROUTED_SCREENS)('%s n’utilise plus la palette terre/vert historique', (screen) => {
    const source = page(screen);
    expect(source).not.toMatch(/#4B2E05/);
    expect(source).not.toMatch(/#357A32/);
    expect(source).not.toMatch(/font-seasons/);
  });

  it('le layout ne porte plus de vert de marque', () => {
    const layout = read('src/components/AdminLayout.tsx');
    expect(layout).not.toMatch(/green-\d/);
  });

  it('les états partagés suivent la même palette', () => {
    const state = read('src/components/admin/AdminState.tsx');
    expect(state).not.toMatch(/#357A32|#4B2E05|font-seasons/);
  });
});

describe('primitives : les écrans réutilisent les composants communs', () => {
  const screensWithHeader = [
    'AdminOrders',
    'AdminReturns',
    'AdminInventory',
    'AdminAnalytics',
    'AdminCRM',
    'AdminBlog',
    'AdminCoupons',
    'AdminProducts',
    'AdminProducers',
    'AdminWorkshops',
    'AdminSettings',
  ];

  it.each(screensWithHeader)('%s rend l’en-tête commun', (screen) => {
    const source = page(screen);
    // Deux générations cohabitent : `AdminPageHeader` (v1) et `StudioHeader`
    // (v2, page pilote). Les deux viennent du même fichier de primitives.
    expect(source).toMatch(/AdminPageHeader|StudioHeader/);
    expect(source).toMatch(/components\/admin\/ui/);
  });

  // Les écrans de liste ouvrent sur des indicateurs de synthèse comme le
  // tableau de bord ; la page de configuration est un formulaire, elle n'en a pas.
  const screensWithStats = screensWithHeader.filter((screen) => screen !== 'AdminSettings');

  it.each(screensWithStats)('%s rend des cartes de statistiques communes', (screen) => {
    expect(page(screen)).toMatch(/AdminStatCard|StudioStat/);
  });

  it('les fenêtres modales passent toutes par le composant commun', () => {
    for (const screen of ['AdminOrders', 'AdminReturns', 'AdminProducts', 'AdminProducers', 'AdminWorkshops', 'AdminBlog', 'AdminCRM']) {
      const source = page(screen);
      expect(source, `${screen} n’utilise pas AdminModal`).toMatch(/AdminModal/);
      // Un `window.confirm` ou `window.prompt` n'est plus acceptable : il casse
      // la maquette et bloque le navigateur.
      expect(source, `${screen} utilise encore un dialogue natif`).not.toMatch(/window\.(confirm|prompt)\(/);
    }
  });

  it('les tableaux passent par le conteneur à défilement commun', () => {
    for (const screen of ['AdminOrders', 'AdminReturns', 'AdminInventory', 'AdminProducts', 'AdminProducers', 'AdminWorkshops']) {
      const source = page(screen);
      expect(source, `${screen} ne réutilise pas AdminTable`).toMatch(/AdminTable/);
    }
  });

  it('les boutons passent par AdminButton (icônes et variantes homogènes)', () => {
    for (const screen of ['AdminOrders', 'AdminReturns', 'AdminInventory', 'AdminAnalytics', 'AdminProducts', 'AdminProducers', 'AdminWorkshops']) {
      expect(page(screen), `${screen} ne réutilise pas AdminButton`).toMatch(/AdminButton/);
    }
  });

  it('le système de design expose bien tous les primitives attendues', () => {
    const ui = read('src/components/admin/ui/index.tsx');
    for (const primitive of [
      'AdminPageHeader',
      'AdminStatCard',
      'AdminStatGrid',
      'AdminBadge',
      'AdminButton',
      'AdminTable',
      'AdminModal',
      'AdminField',
      'AdminSearch',
      'AdminSelect',
      'AdminToolbar',
      'AdminPagination',
      'AdminCard',
    ]) {
      expect(ui, `primitive manquante : ${primitive}`).toMatch(new RegExp(`export const ${primitive}\\b`));
    }
  });

  it('les états partagés sont exportés depuis un seul fichier', () => {
    const state = read('src/components/admin/AdminState.tsx');
    const ui = read('src/components/admin/ui/index.tsx');
    for (const stateComponent of ['AdminLoading', 'AdminError', 'AdminEmpty']) {
      expect(state, `état manquant : ${stateComponent}`).toMatch(
        new RegExp(`export const ${stateComponent}\\b`),
      );
      // Ces états dépendent de `AdminButton` : les redéclarer dans `ui/`
      // créerait un import circulaire.
      expect(ui).not.toMatch(new RegExp(`export const ${stateComponent}\\b`));
    }
  });
});

describe('couleur : réservée aux statuts et aux alertes', () => {
  it('le système de design ne définit de la couleur que pour les états', () => {
    const ui = read('src/components/admin/ui/index.tsx');
    // Vert (favorable), ambre (attention), rouge (danger) : ce sont les seules
    // familles colorées autorisées.
    const colorFamilies = new Set(
      [...ui.matchAll(/(?:bg|text|border)-(\w+?)-(?:50|100|200|500|600|700|900)/g)].map((match) => match[1]),
    );
    const allowed = new Set(['emerald', 'amber', 'rose', 'gray', 'white', 'black', 'ink']);
    for (const family of colorFamilies) {
      expect(allowed.has(family), `famille de couleur hors charte : ${family}`).toBe(true);
    }
  });

  it('aucun écran ne décore un titre ou une carte avec une couleur d’accent', () => {
    for (const screen of ROUTED_SCREENS) {
      const source = page(screen);
      // Un titre coloré en vert/indigo/violet sort de la charte noir & blanc.
      const coloredHeading = /<h[12][^>]*className="[^"]*\b(?:text-green|text-indigo|text-purple|text-blue)-/;
      expect(source, `titre coloré dans ${screen}`).not.toMatch(coloredHeading);
    }
  });
});

describe('structure : chaque page suit la même trame', () => {
  const STRUCTURED = ['AdminOrders', 'AdminReturns', 'AdminInventory', 'AdminAnalytics', 'AdminProducts', 'AdminProducers', 'AdminWorkshops'];

  it.each(STRUCTURED)('%s enchaîne titre → statistiques → filtres → contenu', (screen) => {
    const source = page(screen);
    const header = source.indexOf('<AdminPageHeader');
    const stats = source.indexOf('<AdminStat');
    const toolbar = source.indexOf('<AdminToolbar');
    // Le contenu peut être un tableau, une liste de cartes ou un graphique :
    // on retient le premier bloc de contenu réellement rendu.
    const content = Math.max(
      source.indexOf('<AdminTable'),
      source.indexOf('AdminEmpty'),
      source.indexOf('<AdminSectionTitle'),
    );

    expect(header).toBeGreaterThan(-1);
    expect(stats).toBeGreaterThan(header);
    expect(toolbar).toBeGreaterThan(stats);
    expect(content).toBeGreaterThan(toolbar);
  });

  it('aucun écran ne redéfinit son propre conteneur de page', () => {
    for (const screen of ROUTED_SCREENS) {
      const source = page(screen);
      // Le layout fournit déjà le rembourrage et la largeur maximale.
      expect(source, `${screen} ajoute un fond de page local`).not.toMatch(/min-h-screen bg-\[\#|p-6 lg:p-10 bg-/);
    }
  });
});
