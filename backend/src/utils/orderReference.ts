/** Référence publique : l'UUID reste réservé aux liens et aux opérations internes. */
export const formatOrderReference = (orderNumber: unknown, isDemo = false): string => {
  if (isDemo) return 'Commande de démonstration';
  const value = typeof orderNumber === 'number'
    ? orderNumber
    : typeof orderNumber === 'string' && /^[1-9]\d*$/.test(orderNumber)
      ? Number(orderNumber)
      : NaN;
  return Number.isSafeInteger(value) && value > 0 ? `Commande n°${value}` : 'Commande';
};
