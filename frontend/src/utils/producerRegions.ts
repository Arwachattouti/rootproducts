/**
 * Régions productrices — P1-9 (audit du 6 décembre 2026).
 *
 * La page « Nos origines » regroupait les produits par le champ `origin`, qui
 * est du texte libre. Relevé en base le 6 décembre 2026 (17 produits publiés) :
 *
 *   « Tunisie »              9   ← aucune région réelle
 *   « Béja, Tunisie »        2
 *   « Nabeul, Tunisie »      2
 *   « Tunis »                1
 *   « Soliman, Tunisie »     1
 *   « Soliman, Nabeul, Tunisie » 1  ← deux villes dans une seule valeur
 *   « Tozeur, Tunisie »      1
 *
 * Résultat : 9 produits sur 17 n'avaient aucune origine exploitable, et
 * « Soliman, Nabeul, Tunisie » formait une région à part entière.
 *
 * Ce module ramène chaque valeur vers une région connue, et rend `null` quand
 * la seule information est « Tunisie » : une origine non renseignée ne doit pas
 * être présentée comme une région de production.
 */

export interface ProducerRegion {
  /** Nom canonique affiché (« Béja »). */
  name: string;
  /** Texte de contexte, factuel et sobre. */
  description: string;
}

export const PRODUCER_REGIONS: ProducerRegion[] = [
  { name: 'Béja', description: 'Nord-Ouest, terres céréalières et oliveraies.' },
  { name: 'Nabeul', description: 'Cap Bon, agrumes, fleur d’oranger et poterie.' },
  { name: 'Soliman', description: 'Cap Bon, cultures maraîchères et vergers.' },
  { name: 'Tunis', description: 'Capitale, ateliers et marchés historiques.' },
  { name: 'Sfax', description: 'Centre-Est, huile d’olive et amandes.' },
  { name: 'Kairouan', description: 'Centre, céréales et pâtisserie traditionnelle.' },
  { name: 'Bizerte', description: 'Nord, littoral et produits de la mer.' },
  { name: 'Tozeur', description: 'Sud-Ouest, oasis et dattes.' },
  { name: 'Sousse', description: 'Sahel, oliveraies et artisanat.' },
  { name: 'Gabès', description: 'Sud-Est, oasis maritime et grenades.' },
  { name: 'Kasserine', description: 'Centre-Ouest, montagne et plantes aromatiques.' },
];

/**
 * Coordonnées réelles des régions, pour la carte.
 * Ce sont des centres géographiques, pas la position exacte d’une exploitation
 * (aucun produit ne porte de coordonnée aujourd’hui) : la carte affiche donc
 * « produits de la région », jamais « ce champ, ici ».
 */
export const REGION_COORDINATES: Record<string, [number, number]> = {
  Béja: [36.7256, 9.1817],
  Nabeul: [36.4513, 10.7357],
  Soliman: [36.6964, 10.4917],
  Tunis: [36.8065, 10.1815],
  Sfax: [34.7406, 10.7603],
  Kairouan: [35.6781, 10.0963],
  Bizerte: [37.2744, 9.8739],
  Tozeur: [33.9197, 8.1335],
  Sousse: [35.8256, 10.6084],
  Gabès: [33.8815, 10.0982],
  Kasserine: [35.1676, 8.8365],
};

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/**
 * Découpe une origine en segments comparables.
 * Point délicat : « Tunisie » contient la chaîne « Tunis ». Une recherche
 * naïve par sous-chaîne transformait donc tout le catalogue en « Tunis »
 * (le test `producerRegions.test.ts` a précisément attrapé ce défaut).
 * On compare donc des SEGMENTS ENTIERS, après avoir retiré le nom du pays.
 */
const originSegments = (origin: string): string[] =>
  origin
    .split(/[,;/]|\s+et\s+/i)
    .map((segment) => normalize(segment).replace(/[.]$/, '').trim())
    // « tunisie » est le pays, pas une région : il ne doit pas être comparé.
    .filter((segment) => Boolean(segment) && segment !== 'tunisie');

/** Toutes les régions citées dans un champ `origin` (0, 1 ou plusieurs). */
export const regionsInOrigin = (origin: unknown): string[] => {
  if (typeof origin !== 'string') return [];
  const segments = originSegments(origin);
  if (segments.length === 0) return [];

  const found: string[] = [];
  for (const segment of segments) {
    const region = PRODUCER_REGIONS.find((candidate) => normalize(candidate.name) === segment);
    // Un segment inconnu (« Cap Bon », « Tunisie ») n'est pas transformé en
    // région par ressemblance.
    if (region && !found.includes(region.name)) found.push(region.name);
  }
  return found;
};

/** Région principale d'un produit (la première citée), ou `null`. */
export const primaryRegion = (origin: unknown): string | null => regionsInOrigin(origin)[0] ?? null;

/** Description factuelle d'une région connue. */
export const regionDescription = (name: string): string =>
  PRODUCER_REGIONS.find((region) => region.name === name)?.description ??
  'Région de production à préciser.';

/** Coordonnées d'une région connue, ou `null` (aucune position inventée). */
export const regionCoordinates = (name: string): [number, number] | null =>
  REGION_COORDINATES[name] ?? null;
