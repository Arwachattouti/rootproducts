import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Mise en page des écrans d'administration, vérifiée sur le code source.
 *
 * Aucun navigateur n'est disponible pour mesurer réellement le rendu (ni
 * Chromium ni sortie réseau vers les CDN de navigateurs dans l'environnement
 * de développement). Ces tests couvrent donc les causes de casse responsive
 * les plus fréquentes, de façon reproductible :
 *
 *  1. un tableau large sans conteneur à défilement horizontal déborde de la
 *     page et décale toute l'interface sur mobile ;
 *  2. une largeur fixe en pixels (sans variante `sm:`/`lg:`) dépasse la
 *     largeur d'un téléphone (320–390 px) ;
 *  3. une grille sans point de rupture reste sur une seule colonne minuscule.
 */

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

const ADMIN_SCREENS = [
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
];

const source = (screen: string) => read(`src/pages/admin/${screen}.tsx`);

describe('tableaux : défilement horizontal au lieu d’un débordement', () => {
  it.each(ADMIN_SCREENS)('%s encadre chaque tableau par un conteneur défilant', (screen) => {
    const tsx = source(screen);
    const tables = tsx.match(/<table/g) || [];
    if (tables.length === 0) return;

    // Chaque tableau doit être précédé (dans les 400 caractères) d'un overflow-x-auto.
    let index = tsx.indexOf('<table');
    while (index !== -1) {
      const before = tsx.slice(Math.max(0, index - 400), index);
      expect(before, `tableau sans défilement horizontal dans ${screen}`).toMatch(/overflow-x-auto/);
      index = tsx.indexOf('<table', index + 1);
    }
  });
});

describe('largeurs fixes : toujours neutralisées par un point de rupture', () => {
  it.each(ADMIN_SCREENS)('%s n’impose aucune largeur en pixels supérieure à 320 px', (screen) => {
    const tsx = source(screen);
    const matches = [...tsx.matchAll(/\b(?:min-)?w-\[(\d{3,4})px\]/g)];
    for (const match of matches) {
      const value = Number(match[1]);
      const context = tsx.slice(Math.max(0, match.index! - 80), match.index! + 40);
      if (value > 320) {
        // Une largeur > 320 px ne tient pas sur un téléphone : elle doit être
        // conditionnée à un écran plus large (sm:/md:/lg:/xl:).
        expect(context, `largeur fixe de ${value}px non conditionnée dans ${screen}`).toMatch(
          /(?:sm|md|lg|xl|2xl):(?:min-)?w-\[/,
        );
      }
    }
  });

  it('le contenu principal ne dépasse jamais la fenêtre', () => {
    const layout = read('src/components/AdminLayout.tsx');
    // La zone de contenu est fluide (pas de largeur minimale en dur).
    expect(layout).not.toMatch(/min-w-\[\d{3,}px\]/);
  });
});

describe('grilles : une seule colonne sur téléphone', () => {
  it.each(ADMIN_SCREENS)('%s ne force pas plusieurs colonnes sur petit écran', (screen) => {
    const tsx = source(screen);
    const lines = tsx.split('\n');

    // Une grille à 2–9 colonnes n'est acceptable que si :
    //  - elle démarre à une colonne (`grid-cols-1`) puis s'étend via `sm:`/`md:`… ;
    //  - ou il s'agit d'un duo de valeurs chiffrées, annoté explicitement.
    const offending = lines.filter((line) => {
      const hasUnprefixedMulti = /(^|[\s"'])(?:grid-cols-[2-9])/.test(line);
      if (!hasUnprefixedMulti) return false;
      if (line.includes('data-layout="value-pair"')) return false;
      return !/grid-cols-1/.test(line);
    });

    expect(offending, `colonnes multiples non conditionnées dans ${screen} :\n${offending.join('\n')}`).toEqual([]);
  });
});

describe('barre latérale : repliable sur mobile', () => {
  it('le menu est masqué par défaut et n’apparaît qu’à la demande', () => {
    const layout = read('src/components/AdminLayout.tsx');
    expect(layout).toMatch(/sidebarOpen/);
    // Panneau mobile monté conditionnellement, retiré au-delà de lg.
    expect(layout).toMatch(/\{sidebarOpen && \(/);
    expect(layout).toMatch(/fixed inset-0 z-\[\d+\] lg:hidden/);
    // Fermeture par clic sur l'arrière-plan.
    expect(layout).toMatch(/onClick=\{\(\) => setSidebarOpen\(false\)\}/);
  });

  it('le bouton d’ouverture est réservé aux petits écrans', () => {
    const layout = read('src/components/AdminLayout.tsx');
    expect(layout).toMatch(/lg:hidden/);
  });
});
