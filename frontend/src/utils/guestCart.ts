/**
 * Panier de visiteur (non connecté).
 *
 * Constat P0-3 (audit Phase 1) : `/panier` et `/paiement` sont derrière
 * `ProtectedRoute`, et `POST /api/cart` exige une session. Un visiteur ne
 * pouvait donc pas constituer de panier avant de créer un compte.
 *
 * Décision retenue avec le propriétaire (11/12/2026) : pas de commande invitée,
 * mais un compte créé en une étape dans le tunnel. Pour que ce compte ne fasse
 * pas perdre la sélection, le panier du visiteur est conservé dans le
 * navigateur (`localStorage`) puis fusionné dans le panier serveur au moment de
 * la connexion ou de l'inscription.
 *
 * Ce module ne contient aucun prix ni stock : uniquement des identifiants et
 * des quantités. Le serveur revérifie produit, variante, prix et stock à chaque
 * ajout (`POST /api/cart`), donc un panier local trafiqué ne peut pas fausser
 * un montant : au pire il est refusé (stock insuffisant, produit retiré).
 */

export interface GuestCartLine {
  productId: string;
  variationId?: string;
  quantity: number;
}

const STORAGE_KEY = 'roothistory.guestCart.v1';

/**
 * Le tunnel prend la main sur la fusion au moment de la commande : il doit
 * envoyer les lignes dans la même transaction logique que la commande, sinon
 * deux fusions concurrentes doubleraient les quantités.
 */
let bridgeSuspended = false;
export const suspendGuestCartBridge = (): void => {
  bridgeSuspended = true;
};
export const resumeGuestCartBridge = (): void => {
  bridgeSuspended = false;
};
export const isGuestCartBridgeSuspended = (): boolean => bridgeSuspended;
/** Garde-fou : on ne laisse pas un panier local grossir indéfiniment. */
const MAX_LINES = 40;
const MAX_QUANTITY = 99;

const storage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    // Navigation privée ou stockage bloqué : on reste silencieux, le panier
    // local est un confort, jamais une condition d'achat.
    return null;
  }
};

export const readGuestCart = (): GuestCartLine[] => {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (line): line is GuestCartLine =>
          Boolean(line) &&
          typeof (line as GuestCartLine).productId === 'string' &&
          typeof (line as GuestCartLine).quantity === 'number' &&
          (line as GuestCartLine).quantity > 0,
      )
      .slice(0, MAX_LINES)
      .map((line) => ({
        productId: line.productId,
        variationId: line.variationId || undefined,
        quantity: Math.min(MAX_QUANTITY, Math.floor(line.quantity)),
      }));
  } catch {
    return [];
  }
};

/** Événement émis à chaque modification : le compteur d'en-tête se met à jour. */
export const GUEST_CART_EVENT = 'roothistory:guest-cart-changed';

const notify = (): void => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(GUEST_CART_EVENT));
};

const writeGuestCart = (lines: GuestCartLine[]): void => {
  const store = storage();
  if (!store) return;
  try {
    if (lines.length === 0) store.removeItem(STORAGE_KEY);
    else store.setItem(STORAGE_KEY, JSON.stringify(lines.slice(0, MAX_LINES)));
  } catch {
    // Quota dépassé : on ignore, la commande n'en dépend pas.
  }
  notify();
};

/** Vrai si le visiteur a au moins une ligne en attente. */
export const hasGuestCart = (): boolean => readGuestCart().length > 0;

/** Nombre total d'articles (pour le compteur du panier). */
export const guestCartCount = (): number =>
  readGuestCart().reduce((total, line) => total + line.quantity, 0);

export const addGuestCartLine = (line: GuestCartLine): GuestCartLine[] => {
  const quantity = Math.min(MAX_QUANTITY, Math.max(1, Math.floor(line.quantity)));
  if (!line.productId) return readGuestCart();
  const lines = readGuestCart();
  const index = lines.findIndex(
    (existing) =>
      existing.productId === line.productId &&
      (existing.variationId || undefined) === (line.variationId || undefined),
  );
  if (index >= 0) {
    lines[index] = { ...lines[index], quantity: Math.min(MAX_QUANTITY, lines[index].quantity + quantity) };
  } else if (lines.length < MAX_LINES) {
    lines.push({ productId: line.productId, variationId: line.variationId || undefined, quantity });
  }
  writeGuestCart(lines);
  return lines;
};

export const removeGuestCartLine = (productId: string, variationId?: string): GuestCartLine[] => {
  const lines = readGuestCart().filter(
    (line) =>
      !(
        line.productId === productId &&
        (line.variationId || undefined) === (variationId || undefined)
      ),
  );
  writeGuestCart(lines);
  return lines;
};

export const clearGuestCart = (): void => writeGuestCart([]);

type UpdateCartTrigger = (args: {
  productId: string;
  variationId?: string;
  quantity: number;
}) => { unwrap: () => Promise<unknown> } | Promise<{ unwrap: () => Promise<unknown> }>;

/**
 * Fusionne le panier local dans le panier serveur, puis vide le panier local.
 *
 * À appeler juste après une connexion ou une inscription réussie. Chaque ligne
 * est envoyée par `POST /api/cart` : le serveur revérifie le produit, la
 * variante et le stock, et refuse une ligne impossible sans annuler les autres.
 * Le résultat est donc rendu au fur et à mesure, sans jamais réécrire une
 * quantité serveur existante (le serveur additionne, il ne remplace pas).
 */
export const mergeGuestCartIntoAccount = async <TCart = unknown>(
  updateCart: UpdateCartTrigger,
): Promise<{ merged: number; failed: GuestCartLine[]; cart: TCart | null }> => {
  const lines = readGuestCart();
  if (lines.length === 0) return { merged: 0, failed: [], cart: null };

  const failed: GuestCartLine[] = [];
  let merged = 0;
  // Le serveur revérifie prix et stock : on garde son dernier panier complet
  // pour que le tunnel commande exactement ce qu'il vient d'afficher.
  let cart: TCart | null = null;
  for (const line of lines) {
    try {
      const request = await updateCart({
        productId: line.productId,
        variationId: line.variationId,
        quantity: line.quantity,
      });
      const result = await request.unwrap();
      if (result && typeof result === 'object') cart = result as TCart;
      merged += 1;
    } catch {
      failed.push(line);
    }
  }

  // Seules les lignes refusées restent : l'utilisateur peut les corriger
  // (stock épuisé, produit retiré) au lieu de les voir disparaître.
  writeGuestCart(failed);
  return { merged, failed, cart };
};
