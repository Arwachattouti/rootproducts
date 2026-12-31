/** Montant décimal non négatif compatible avec numeric(12,3), en DT. */
export const readMoneyAmount = (value: unknown): number | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = typeof value === 'string' ? value.trim() : String(value);
  // Éviter qu'une multiplication binaire imprécise rejette un millième valide.
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(text)) return null;
  const amount = Number(text);
  return Number.isFinite(amount) && amount <= 999_999_999.999 ? amount : null;
};
