import { readMoneyAmount } from './pricing';

/** Affichage fidèle des montants en dinars, sans convertir une valeur absente en zéro. */
export const formatOrderAmount = (value: unknown): string => {
  const amount = readMoneyAmount(value);
  return amount === null ? 'Indisponible' : `${amount.toFixed(3)} DT`;
};

export const readOrderQuantity = (value: unknown): number | null => {
  const quantity = typeof value === 'number' ? value :
    typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : null;
};

/** Calcul d'affichage en millièmes ; ne remplace jamais le total enregistré. */
export const formatOrderLineAmount = (price: unknown, quantity: unknown): string => {
  const amount = readMoneyAmount(price);
  const count = readOrderQuantity(quantity);
  if (amount === null || count === null) return 'Indisponible';
  const millimes = Math.round(amount * 1000) * count;
  return Number.isSafeInteger(millimes) && millimes <= 999_999_999_999
    ? `${(millimes / 1000).toFixed(3)} DT`
    : 'Indisponible';
};

export const formatOrderDate = (value: unknown): string => {
  if (typeof value !== 'string' || !value.trim()) return 'Date indisponible';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date indisponible' : date.toLocaleDateString('fr-FR', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
};

export const orderText = (value: unknown): string => typeof value === 'string' ? value : '';
