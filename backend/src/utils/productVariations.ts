/** Vérifie le format des variantes déjà converties par toApiRow.
 * Les identifiants manquants ont alors reçu le même identifiant synthétique
 * que la RPC. Les valeurs malformées ne doivent pas devenir achetables.
 */
export const hasValidProductVariations = (value: unknown): boolean => {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
    const { _id, weight } = entry as { _id?: unknown; weight?: unknown };
    if (typeof _id !== 'string' || !_id || _id !== _id.trim() || _id.length > 255 || seen.has(_id) ||
        (weight != null && typeof weight !== 'string')) return false;
    seen.add(_id);
  }
  return true;
};
