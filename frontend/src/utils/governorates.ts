/**
 * Les 24 gouvernorats tunisiens.
 *
 * P0-2 (audit Phase 1) : le tunnel proposait un champ ville libre
 * `placeholder="Ville / Gouvernorat"` ; aucune adresse n'était normalisée, donc
 * aucun frais par zone ni aucun tri logistique n'était possible.
 *
 * Source unique côté front : cette liste est reprise à l'identique par
 * `backend/src/validations/OrderValidation.ts` (le serveur reste l'autorité,
 * il refuse un gouvernorat absent de sa liste). Un test backend vérifie que les
 * deux listes ne divergent pas.
 */
export const GOVERNORATES = [
  'Ariana',
  'Béja',
  'Ben Arous',
  'Bizerte',
  'Gabès',
  'Gafsa',
  'Jendouba',
  'Kairouan',
  'Kasserine',
  'Kébili',
  'Le Kef',
  'Mahdia',
  'La Manouba',
  'Médenine',
  'Monastir',
  'Nabeul',
  'Sfax',
  'Sidi Bouzid',
  'Siliana',
  'Sousse',
  'Tataouine',
  'Tozeur',
  'Tunis',
  'Zaghouan',
] as const;

export type Governorate = (typeof GOVERNORATES)[number];

/** Vrai si la valeur est un gouvernorat de la liste officielle. */
export const isGovernorate = (value: string): value is Governorate =>
  (GOVERNORATES as readonly string[]).includes(value);
