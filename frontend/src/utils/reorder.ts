/**
 * « Commander à nouveau » — P1-11 (audit du 6 décembre 2026).
 *
 * Le compte client listait les commandes mais ne permettait pas de les
 * rejouer : 0 occurrence de « commander à nouveau » dans tout le front, et le
 * client devait retrouver chaque produit à la main.
 *
 * Ce module ne fait qu'une chose : transformer les lignes d'une commande en
 * lignes de panier réutilisables, en gardant la quantité réellement commandée.
 * Le panier du serveur applique ensuite ses propres règles (stock, produit
 * retiré du catalogue) : rien n'est ajouté ici de force.
 */

export interface OrderLine {
  product?: unknown;
  name?: string;
  quantity?: number;
  variation?: string;
  variationId?: string;
}

export interface CartLineToRestore {
  productId: string;
  variationId?: string;
  quantity: number;
}

/** Identifiant produit d'une ligne de commande (objet imbriqué ou chaîne). */
export const lineProductId = (line: OrderLine): string | null => {
  const raw = line.product;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (raw && typeof raw === 'object') {
    const candidate = raw as { _id?: unknown; id?: unknown };
    const id = candidate._id ?? candidate.id;
    if (typeof id === 'string' && id.trim()) return id.trim();
  }
  return null;
};

/**
 * Prépare les lignes à réinjecter dans le panier.
 * Une ligne sans produit identifiable est ignorée (elle ne peut pas être
 * rachetée) ; une quantité absente retombe à 1.
 */
export const linesToRestore = (items: OrderLine[] | undefined | null): CartLineToRestore[] => {
  if (!Array.isArray(items)) return [];
  return items.flatMap((line) => {
    const productId = lineProductId(line);
    if (!productId) return [];
    const quantity = Number(line.quantity);
    return [
      {
        productId,
        ...(line.variationId ? { variationId: line.variationId } : {}),
        quantity: Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1,
      },
    ];
  });
};

/** Nombre total d'articles d'une commande (pour un libellé honnête). */
export const totalItemCount = (items: OrderLine[] | undefined | null): number =>
  (items ?? []).reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
