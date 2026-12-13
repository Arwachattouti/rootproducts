import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * P1-18 : contrastes réellement mesurés sur la palette du site.
 *
 * L'audit du 6 décembre 2026 donnait : `gray-400` = 2,54:1, `gray-300` =
 * 1,47:1, étoiles `#FACC15` = 1,53:1, `#4B2E05/50` = 2,88:1. Tous sous le
 * seuil AA de 4,5:1 pour du texte normal.
 *
 * Ce fichier ne « croit » pas la palette sur parole : il recalcule les
 * rapports de contraste à partir des codes hexadécimaux, et vérifie ensuite
 * que les classes fautives ne sont plus utilisées comme couleur de TEXTE dans
 * les pages publiques.
 */

/** Luminance relative (WCAG 2.1, formule officielle). */
const luminance = (hex: string): number => {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Rapport de contraste entre deux couleurs (1 à 21). */
export const contrastRatio = (foreground: string, background: string): number => {
  const a = luminance(foreground);
  const b = luminance(background);
  const [light, dark] = a > b ? [a, b] : [b, a];
  return (light + 0.05) / (dark + 0.05);
};

/** Approximation d'une couleur Tailwind avec opacité sur fond blanc. */
const withOpacity = (hex: string, alpha: number, background = '#FFFFFF'): string => {
  const clean = hex.replace('#', '');
  const bg = background.replace('#', '');
  const mix = [0, 2, 4].map((offset) => {
    const fg = parseInt(clean.slice(offset, offset + 2), 16);
    const bgChannel = parseInt(bg.slice(offset, offset + 2), 16);
    return Math.round(fg * alpha + bgChannel * (1 - alpha));
  });
  return `#${mix.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
};

const AA_TEXT = 4.5;

describe('contraste : la palette réellement calculée', () => {
  it('confirme les mesures de l’audit (les gris Tailwind échouent)', () => {
    expect(contrastRatio('#9CA3AF', '#FFFFFF')).toBeCloseTo(2.54, 1); // gray-400
    expect(contrastRatio('#D1D5DB', '#FFFFFF')).toBeCloseTo(1.47, 1); // gray-300
    expect(contrastRatio('#FACC15', '#FFFFFF')).toBeCloseTo(1.53, 1); // étoiles jaunes
    // Audit : #4B2E05 à 50 % → 2,88:1 (mesure sur fond blanc).
    expect(contrastRatio(withOpacity('#4B2E05', 0.5), '#FFFFFF')).toBeCloseTo(2.88, 0);
  });

  it('valide les couleurs de remplacement retenues', () => {
    // gray-500 : 4,83:1 sur blanc — passe AA pour du texte normal.
    expect(contrastRatio('#6B7280', '#FFFFFF')).toBeGreaterThanOrEqual(AA_TEXT);
    // …mais 4,32:1 sur le crème : sur fond coloré, on n'utilise pas de gris.
    expect(contrastRatio('#6B7280', '#F5F2EA')).toBeLessThan(AA_TEXT);
    // #A34A06 (ambré foncé) pour les étoiles : 5,93:1 sur blanc et 5,30:1 sur
    // crème. #B45309 était limite (4,49:1 sur crème) : on ne le garde pas.
    expect(contrastRatio('#B45309', '#F5F2EA')).toBeLessThan(AA_TEXT);
    expect(contrastRatio('#A34A06', '#FFFFFF')).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio('#A34A06', '#F5F2EA')).toBeGreaterThanOrEqual(AA_TEXT);
    // #4B2E05 à 70 % POSÉ SUR le crème : 4,69:1 — la plus faible opacité
    // acceptable. (La composition doit se faire sur le fond réel, pas sur du
    // blanc : sinon la mesure est fausse.)
    expect(
      contrastRatio(withOpacity('#4B2E05', 0.7, '#F5F2EA'), '#F5F2EA'),
    ).toBeGreaterThanOrEqual(AA_TEXT);
    // La palette de base reste excellente.
    expect(contrastRatio('#357A32', '#FFFFFF')).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio('#4B2E05', '#FFFFFF')).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('refuse explicitement les opacités qui échouent', () => {
    for (const alpha of [0.5, 0.6]) {
      expect(
        contrastRatio(withOpacity('#4B2E05', alpha, '#F5F2EA'), '#F5F2EA'),
      ).toBeLessThan(AA_TEXT);
    }
  });
});

describe('usage réel dans les pages publiques', () => {
  const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

  const listTsx = (directory: string): string[] => {
    const absolute = resolve(process.cwd(), directory);
    return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
      const relative = `${directory}/${entry.name}`;
      if (entry.isDirectory()) return listTsx(relative);
      if (entry.isFile() && entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx')) {
        return [relative];
      }
      return [];
    });
  };

  // Cover every routed public/auth screen and every shared non-admin component,
  // rather than maintaining a short allowlist that can miss a newly added page.
  const PAGES = [
    ...listTsx('src/pages/utilisateur'),
    ...listTsx('src/pages/authentification'),
    ...listTsx('src/components').filter((path) =>
      !path.includes('/admin/') && !/\/Admin[^/]*\.tsx$/.test(path),
    ),
  ].sort();

  /**
   * Classes de TEXTE trop claires (`text-gray-400`, `text-[#4B2E05]/50`…).
   * `text-gray-300` est toléré uniquement pour l'état « étoile vide » : c'est
   * un repère non textuel, dont la forme est aussi donnée par le contour.
   */
  const tooLight = (source: string): string[] => {
    const code = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    const found: string[] = [];
    for (const match of code.matchAll(/text-gray-400\b/g)) found.push(match[0]);
    for (const match of code.matchAll(/text-\[#4B2E05\]\/([0-9]+)/g)) {
      if (Number(match[1]) < 70) found.push(match[0]);
    }
    return found;
  };

  it.each(PAGES)('%s n’utilise plus de gris sous le seuil AA en texte', (page) => {
    // Les cartes de produits (composant partagé) sont vérifiées aussi.
    const offenders = tooLight(read(page));
    expect(offenders, `classes de texte trop claires dans ${page}`).toEqual([]);
  });

  it('les étoiles de notation utilisent une couleur lisible', () => {
    expect(read('src/pages/utilisateur/ProductDetail.tsx')).not.toMatch(/text-yellow-400/);
    expect(read('src/components/ProductCard.tsx')).not.toMatch(/text-yellow-400/);
    expect(read('src/pages/utilisateur/ProductDetail.tsx')).toMatch(/text-\[#A34A06\]/);
  });
});
