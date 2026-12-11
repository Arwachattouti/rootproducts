/**
 * Poids et prix au kilo — P1-7 (audit du 6 décembre 2026).
 *
 * Les fiches produit affichaient « 250g » et « 12,500 DT » côte à côte, sans
 * aucun moyen de comparer deux formats : le client ne pouvait pas savoir si
 * 250 g à 12,5 DT était plus cher que 500 g à 20 DT. `products.weight` existe
 * en base mais n'était qu'un texte libre (« 250g », « 1 kg », « 100 ml ») :
 * il faut d'abord le lire, et surtout refuser de calculer quand l'unité n'est
 * pas une masse (les millilitres ne se comparent pas à des grammes).
 */

export type WeightUnit = 'g' | 'kg' | 'ml' | 'cl' | 'l';

export interface ParsedWeight {
  /** Valeur numérique dans l'unité d'origine. */
  value: number;
  unit: WeightUnit;
  /** Masse en grammes (null pour les volumes : on ne convertit pas). */
  grams: number | null;
}

const UNIT_ALIASES: Record<string, WeightUnit> = {
  g: 'g',
  gr: 'g',
  gramme: 'g',
  grammes: 'g',
  kg: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogramme: 'kg',
  kilogrammes: 'kg',
  ml: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  cl: 'cl',
  centilitre: 'cl',
  centilitres: 'cl',
  l: 'l',
  litre: 'l',
  litres: 'l',
};

/**
 * Lit un poids écrit librement. Renvoie `null` dès que la valeur n'est pas
 * exploitable : mieux vaut ne rien afficher qu'un prix au kilo faux.
 */
export const parseWeight = (raw: unknown): ParsedWeight | null => {
  if (typeof raw !== 'string') return null;

  // « 1,5 kg », « 250 g », « 100ml », « 0.5KG »
  const match = raw.trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*([a-zéè]+)\.?$/);
  if (!match) return null;

  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;

  const unit = UNIT_ALIASES[match[2]];
  if (!unit) return null;

  const grams =
    unit === 'g'
      ? value
      : unit === 'kg'
        ? value * 1000
        : null; // les volumes restent des volumes

  return { value, unit, grams };
};

/**
 * Prix au kilo, en dinars. `null` si le poids est absent, illisible ou exprimé
 * en volume : on n'invente pas d'équivalent « au litre » à partir d'une masse.
 */
export const pricePerKilo = (
  price: number | null | undefined,
  weight: unknown,
): number | null => {
  const parsed = parseWeight(weight);
  if (!parsed || parsed.grams === null || parsed.grams <= 0) return null;
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return (amount / parsed.grams) * 1000;
};

/** Libellé prêt à afficher : « 50,000 DT/kg » ; `null` si non calculable. */
export const formatPricePerKilo = (
  price: number | null | undefined,
  weight: unknown,
  format: (value: number) => string,
): string | null => {
  const perKilo = pricePerKilo(price, weight);
  if (perKilo === null) return null;
  return `${format(perKilo)}/kg`;
};

/** Prix au litre, en dinars. `null` si le poids n'est pas un volume. */
export const pricePerLitre = (
  price: number | null | undefined,
  weight: unknown,
): number | null => {
  const parsed = parseWeight(weight);
  if (!parsed || parsed.grams !== null) return null;
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const litres = parsed.unit === 'l' ? parsed.value : parsed.unit === 'cl' ? parsed.value / 100 : parsed.value / 1000;
  if (litres <= 0) return null;
  return amount / litres;
};

/**
 * Prix de référence pour comparer deux formats : au kilo si le poids est une
 * masse, au litre si c'est un volume. `null` quand la comparaison n'a pas de
 * sens (poids absent, illisible, ou unité inconnue).
 */
export const pricePerReference = (
  price: number | null | undefined,
  weight: unknown,
): { value: number; label: 'kg' | 'L' } | null => {
  const perKilo = pricePerKilo(price, weight);
  if (perKilo !== null) return { value: perKilo, label: 'kg' };
  const perLitre = pricePerLitre(price, weight);
  if (perLitre !== null) return { value: perLitre, label: 'L' };
  return null;
};
