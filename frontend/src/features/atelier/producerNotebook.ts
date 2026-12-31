/**
 * Atelier « Carnets de terroir » — logique de données (100 % locale).
 *
 * Collection de démonstration conservée dans le localStorage du navigateur.
 * Elle ne crée aucun produit achetable, ne publie rien dans la boutique et
 * n'est synchronisée entre aucun appareil. Voir docs/producteurs.md.
 *
 * Le stockage est injectable pour permettre les tests automatisés
 * (frontend/src/features/atelier/producerNotebook.test.ts).
 */

export type NotebookImageId = 'miel' | 'olives' | 'figues';

export interface NotebookProducer {
  id: string;
  name: string;
  locality: string;
  /** Savoir-faire (filtre de l'annuaire) */
  knowHow: string;
  season: string;
  history: string;
  /** Produits illustratifs, un par ligne dans le formulaire */
  products: string[];
  /** Illustration intégrée ou photo importée (data URL) */
  image: NotebookImageId | 'custom';
  customImageDataUrl?: string;
  /** Mention d'origine affichée sur la fiche (« Exemple fourni », « Exemple fictif »…) */
  exampleLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotebookProducerInput {
  name: string;
  locality: string;
  knowHow: string;
  season: string;
  history: string;
  products: string[];
  image: NotebookImageId | 'custom';
  customImageDataUrl?: string;
  exampleLabel?: string;
}

export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export const NOTEBOOK_STORAGE_KEY = 'root-carnets-producteurs-v1';

export const NOTEBOOK_IMAGES: Record<NotebookImageId, { src: string; alt: string }> = {
  miel: {
    src: '/images/carnets/miel-romarin.jpg',
    alt: 'Pot de miel ambré et rayon de miel posés sur une pierre, romarin en fleurs et ruches au soleil levant',
  },
  olives: {
    src: '/images/carnets/olives.jpg',
    alt: 'Panier d’olives fraîchement cueillies sous un olivier, verger en terrasses au lever du jour',
  },
  figues: {
    src: '/images/carnets/figues.jpg',
    alt: 'Bol de figues violettes et figues ouvertes sur une pierre claire, feuilles et fenêtre de ferme',
  },
};

const memoryFallback: KeyValueStorage = (() => {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => { store.set(key, value); },
    removeItem: (key) => { store.delete(key); },
  };
})();

/**
 * localStorage du navigateur s'il est seulement accessible.
 * On ne teste PAS l'écriture ici : si le stockage refuse d'écrire (quota,
 * mode privé), l'échec doit remonter via `saveNotebook` -> false pour être
 * affiché à l'utilisatrice, plutôt que d'être masqué par un repli muet.
 */
export const getDefaultStorage = (): KeyValueStorage => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return memoryFallback;
    return window.localStorage;
  } catch {
    return memoryFallback;
  }
};

const createId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `exemple-${crypto.randomUUID()}`;
  } catch { /* repli ci-dessous */ }
  return `exemple-fiche-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

/** Trois exemples illustrés initiaux (aucun produit achetable, aucun partenaire publié). */
export const NOTEBOOK_SEED: NotebookProducer[] = [
  {
    id: 'exemple-jamel-chattouti',
    name: 'Jamel Chattouti',
    locality: 'Nefza, Béja',
    knowHow: 'Apiculture familiale traditionnelle',
    season: 'Printemps / été',
    history:
      'Apiculteur familial depuis vingt ans en zone forestière de Nefza, en deuxième génération. Une production artisanale qui suit le rythme des floraisons, du romarin au printemps aux fleurs des vergers. (Exemple fourni — photo d’illustration, pas un portrait du producteur.)',
    products: ['Miel naturel extra', 'Miel de romarin', 'Pollen', 'Cire d’abeille'],
    image: 'miel',
    exampleLabel: 'Exemple fourni',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'exemple-verger-de-sejnane',
    name: 'Le Verger de Sejnane',
    locality: 'Sejnane, Bizerte',
    knowHow: 'Oléiculture',
    season: 'Automne / hiver',
    history:
      'Un verger familial fictif des collines de Sejnane, où l’on cueille les olives à la main pour une huile pressée à froid. (Exemple fictif créé pour l’atelier.)',
    products: ['Huile d’olive vierge extra', 'Olives de table'],
    image: 'olives',
    exampleLabel: 'Exemple fictif',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'exemple-figueraie-des-collines',
    name: 'La Figueraie des Collines',
    locality: 'Djebba, Béja',
    knowHow: 'Arboriculture',
    season: 'Été',
    history:
      'Une figueraie fictive sur les hauteurs de Djebba, récoltée à la main à l’aube pour préserver la fraîcheur des fruits. (Exemple fictif créé pour l’atelier.)',
    products: ['Figues fraîches', 'Figues séchées', 'Confiture de figues'],
    image: 'figues',
    exampleLabel: 'Exemple fictif',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
];

/**
 * Charge la collection. Premier lancement (aucune clé) : amorce avec les
 * trois exemples. Une collection vide enregistrée est respectée telle quelle
 * (choix de l'utilisatrice de tout supprimer) — jamais de ré-amorçage forcé.
 */
export const loadNotebook = (storage: KeyValueStorage = getDefaultStorage()): NotebookProducer[] => {
  let raw: string | null = null;
  try {
    raw = storage.getItem(NOTEBOOK_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === null) {
    const seed = NOTEBOOK_SEED.map((producer) => ({ ...producer }));
    saveNotebook(seed, storage);
    return seed;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as NotebookProducer[];
  } catch { /* données illisibles : repli sur les exemples, sans écraser l'existant */ }
  return NOTEBOOK_SEED.map((producer) => ({ ...producer }));
};

/** Enregistre la collection. Retourne false en cas d'échec (quota, mode privé…) — jamais de faux succès. */
export const saveNotebook = (
  producers: NotebookProducer[],
  storage: KeyValueStorage = getDefaultStorage(),
): boolean => {
  try {
    storage.setItem(NOTEBOOK_STORAGE_KEY, JSON.stringify(producers));
    return true;
  } catch {
    return false;
  }
};

export const addProducer = (
  producers: NotebookProducer[],
  input: NotebookProducerInput,
): NotebookProducer[] => {
  const now = new Date().toISOString();
  const fiche: NotebookProducer = {
    ...input,
    id: createId(),
    createdAt: now,
    updatedAt: now,
  };
  return [...producers, fiche];
};

export const updateProducer = (
  producers: NotebookProducer[],
  id: string,
  input: NotebookProducerInput,
): NotebookProducer[] =>
  producers.map((producer) =>
    producer.id === id
      ? { ...producer, ...input, id: producer.id, createdAt: producer.createdAt, updatedAt: new Date().toISOString() }
      : producer,
  );

export const removeProducer = (producers: NotebookProducer[], id: string): NotebookProducer[] =>
  producers.filter((producer) => producer.id !== id);

/** Texte libre « un produit par ligne » -> liste nettoyée. */
export const parseProductsText = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

export const getNotebookImage = (producer: NotebookProducer): { src: string; alt: string } => {
  if (producer.image === 'custom' && producer.customImageDataUrl) {
    return { src: producer.customImageDataUrl, alt: `Photo associée à ${producer.name}` };
  }
  return NOTEBOOK_IMAGES[producer.image === 'custom' ? 'miel' : producer.image];
};

/** Formats acceptés pour une photo importée dans l'atelier. */
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 600 * 1024;

export const validateImageFile = (file: { type: string; size: number }): string | null => {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Format non accepté : JPEG, PNG ou WebP uniquement.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image trop lourde : 600 Ko maximum.';
  }
  return null;
};
