import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const sourceFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return ['.ts', '.tsx', '.css'].includes(extname(path)) && !/\.test\.[^.]+$/.test(path) ? [path] : [];
  });

describe('contrats visuels et navigation', () => {
  it('n’utilise plus le beige remplacé par du blanc dans le code du site', () => {
    const oldColor = ['#f5', 'f2ea'].join('');
    const matches = sourceFiles(resolve(process.cwd(), 'src')).filter((path) =>
      readFileSync(path, 'utf8').toLowerCase().includes(oldColor),
    );
    expect(matches).toEqual([]);
  });

  it('conserve la page et la route Carte même si elles ne figurent plus dans les menus', () => {
    const router = read('src/routes/AppRouter.tsx');
    expect(router).toMatch(/import Carte from ['"]\.\.\/pages\/utilisateur\/Carte['"]/);
    expect(router).toMatch(/<Route path="\/carte" element=\{<Carte\s*\/>\}/);
    expect(read('src/pages/utilisateur/Carte.tsx')).toMatch(/export default Carte/);
  });
});
