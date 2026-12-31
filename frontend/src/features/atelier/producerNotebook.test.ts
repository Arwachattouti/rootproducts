import { describe, expect, it } from 'vitest';
import {
  addProducer,
  loadNotebook,
  parseProductsText,
  removeProducer,
  saveNotebook,
  updateProducer,
  validateImageFile,
  type KeyValueStorage,
  type NotebookProducerInput,
} from './producerNotebook';

/** Stockage factice en mémoire, fidèle à l'interface localStorage. */
const createFakeStorage = (): KeyValueStorage => {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => { store.set(key, value); },
    removeItem: (key) => { store.delete(key); },
  };
};

const sampleInput = (overrides: Partial<NotebookProducerInput> = {}): NotebookProducerInput => ({
  name: 'Ferme de Test',
  locality: 'Testville, Tunis',
  knowHow: 'Apiculture',
  season: 'Printemps',
  history: 'Une histoire de test.',
  products: ['Miel'],
  image: 'miel',
  ...overrides,
});

describe('parcours atelier : ajouter → modifier → recharger → supprimer', () => {
  it('ajoute une fiche, la persiste, la renomme, puis la supprime', () => {
    const storage = createFakeStorage();

    // Premier chargement : amorçage avec les exemples
    const initial = loadNotebook(storage);
    expect(initial.length).toBe(3);

    // Ajout d'une fiche
    const withAdded = addProducer(initial, sampleInput());
    expect(withAdded.length).toBe(4);
    expect(withAdded[3].id).toMatch(/^exemple-/);
    expect(saveNotebook(withAdded, storage)).toBe(true);

    // Rechargement : la fiche ajoutée est toujours là (persistance)
    const afterReload = loadNotebook(storage);
    const added = afterReload.find((p) => p.name === 'Ferme de Test');
    expect(added).toBeDefined();

    // Modification du nom
    const renamed = updateProducer(afterReload, added!.id, sampleInput({ name: 'Ferme Renommée' }));
    expect(saveNotebook(renamed, storage)).toBe(true);

    // Rechargement après modification
    const afterRename = loadNotebook(storage);
    expect(afterRename.some((p) => p.name === 'Ferme Renommée')).toBe(true);
    expect(afterRename.some((p) => p.name === 'Ferme de Test')).toBe(false);

    // Suppression puis rechargement : absence vérifiée
    const afterDelete = removeProducer(afterRename, added!.id);
    expect(saveNotebook(afterDelete, storage)).toBe(true);
    const finalReload = loadNotebook(storage);
    expect(finalReload.some((p) => p.id === added!.id)).toBe(false);
    expect(finalReload.length).toBe(3);
  });

  it('respecte une collection entièrement vidée (aucun ré-amorçage forcé)', () => {
    const storage = createFakeStorage();
    expect(saveNotebook([], storage)).toBe(true);
    expect(loadNotebook(storage)).toEqual([]);
  });

  it('signale un échec d’enregistrement au lieu d’annoncer un succès', () => {
    const failingStorage: KeyValueStorage = {
      getItem: () => null,
      setItem: () => { throw new Error('Quota dépassé'); },
      removeItem: () => undefined,
    };
    expect(saveNotebook([], failingStorage)).toBe(false);
  });
});

describe('helpers', () => {
  it('parseProductsText : une ligne par produit, lignes vides ignorées', () => {
    expect(parseProductsText('Miel\n\n  Pollen  \nCire\n')).toEqual(['Miel', 'Pollen', 'Cire']);
    expect(parseProductsText('')).toEqual([]);
  });

  it('validateImageFile : formats et taille', () => {
    expect(validateImageFile({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validateImageFile({ type: 'image/webp', size: 600 * 1024 })).toBeNull();
    expect(validateImageFile({ type: 'image/gif', size: 1000 })).toMatch(/Format/);
    expect(validateImageFile({ type: 'image/png', size: 600 * 1024 + 1 })).toMatch(/600 Ko/);
  });
});
