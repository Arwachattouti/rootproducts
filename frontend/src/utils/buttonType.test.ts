import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Boutons sans `type` : un piège réel, pas une coquetterie.
 *
 * En HTML, un `<button>` sans attribut `type` vaut `type="submit"`. Dès qu'un
 * tel bouton se trouve dans un `<form>`, un clic déclenche l'envoi du
 * formulaire — au lieu de l'action prévue (ouvrir un menu, changer une
 * quantité, fermer une fenêtre).
 *
 * Le front comptait **82 boutons sans `type`**, dont plusieurs dans des pages
 * qui contiennent un `<form>` (panier, produits, détail de commande). Le défaut
 * est latent : il ne se voit que le jour où un bloc est déplacé dans un
 * formulaire, ou quand un formulaire est ajouté autour d'existants. C'est
 * exactement le genre de régression qu'aucun test ne rattrape ensuite.
 *
 * Règle vérifiée ici : tout `<button>` du front déclare son `type`.
 */

const SRC = resolve(process.cwd(), 'src');

const walk = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (entry.endsWith('.tsx')) out.push(full);
  }
  return out;
};

/** Boutons ouvrants sans `type=` (fermants exclus, commentaires exclus). */
const buttonsWithoutType = (source: string): number[] => {
  const lines: number[] = [];
  // Retire les commentaires de bloc pour ne pas signaler un exemple cité.
  const cleaned = source.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '));
  for (const match of cleaned.matchAll(/<button\b([^>]*)>/g)) {
    if (/\btype\s*=/.test(match[1])) continue;
    lines.push(cleaned.slice(0, match.index).split('\n').length);
  }
  return lines;
};

describe('Boutons : type explicite obligatoire', () => {
  const files = walk(SRC);

  it('analyse bien l’ensemble du front (pas un fichier isolé)', () => {
    expect(files.length).toBeGreaterThan(60);
  });

  it('aucun bouton ne dépend du comportement `submit` par défaut', () => {
    const offenders = files.flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return buttonsWithoutType(source).map((line) => `${file.replace(SRC + '/', 'src/')}:${line}`);
    });
    expect(offenders, `boutons sans type= : ${offenders.join(', ')}`).toEqual([]);
  });

  it('les boutons d’envoi de formulaire le déclarent explicitement', () => {
    // `submit` reste légitime — mais doit être écrit, pas hérité d'un défaut.
    const contact = readFileSync(resolve(SRC, 'pages/utilisateur/Contact.tsx'), 'utf8');
    expect(contact).toMatch(/<button\s+type="submit"/);
  });
});
