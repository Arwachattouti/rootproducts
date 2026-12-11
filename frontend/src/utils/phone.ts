/**
 * Numéro de téléphone tunisien — même règle que le serveur
 * (`backend/src/validations/UserValidation.ts` et `OrderValidation.ts`).
 *
 * P0-1 (audit Phase 1) : le tunnel demandait le téléphone sans jamais vérifier
 * son format ni l'envoyer. On normalise ici pour que ce qui est affiché dans le
 * récapitulatif soit exactement ce qui sera stocké sur la commande.
 *
 * Accepte : `98 123 456`, `+216 98 123 456`, `216 98 123 456`, `098123456`.
 * Renvoie `216XXXXXXXX` (forme stockée) ou `null` si le numéro est invalide.
 */
export const normalizeTunisianPhone = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  // `098123456` (forme locale avec le 0) est accepté, comme `+216 98 123 456`.
  const digits = String(raw).replace(/[\s.\-()+]/g, '');
  if (!/^(216)?0?[2-9]\d{7}$/.test(digits)) return null;
  const local = digits.replace(/^216/, '').replace(/^0/, '');
  return `216${local}`;
};

/** Affichage lisible : `21698123456` → `+216 98 123 456`. */
export const formatTunisianPhone = (raw: string | null | undefined): string => {
  const normalized = normalizeTunisianPhone(raw);
  if (!normalized) return raw ? String(raw) : '';
  const local = normalized.slice(3);
  return `+216 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)}`;
};
