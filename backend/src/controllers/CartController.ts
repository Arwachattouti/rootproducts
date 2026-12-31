import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { insertRow, selectOne, updateRows } from '../db/supabaseRest';
import { visibleProductImages } from '../utils/productImages';
import { hasValidProductVariations } from '../utils/productVariations';

// Le stock persisté est un entier PostgreSQL ; une valeur illisible ne doit
// pas contourner une comparaison JavaScript avec NaN.
const readStockCount = (value: unknown): number | null => {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return null;
    const count = Number(value);
    return Number.isSafeInteger(count) && count >= 0 && count <= 2_147_483_647 ? count : null;
};

const getOrCreateCart = async (userId: string) => {
    const existing = await selectOne('carts', { userId });
    if (existing) return existing;
    try {
        return await insertRow('carts', { userId, items: [] });
    } catch (error: any) {
        // Deux onglets peuvent initialiser le même panier simultanément.
        if (error?.status === 409 || error?.code === '23505') {
            const createdByOtherRequest = await selectOne('carts', { userId });
            if (createdByOtherRequest) return createdByOtherRequest;
        }
        throw error;
    }
};

// Ne jamais supprimer les lignes pendant une lecture. Les références qui ne
// peuvent plus être hydratées sont comptées sans exposer de produit de démo.
const resolveCartItems = async (cart: any) => {
    if (!Array.isArray(cart.items)) throw new Error('Cart items invalid');
    return Promise.all(cart.items.map(async (item: unknown) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return { item, product: null };
        const { product: productId, quantity, variationId } = item as Record<string, unknown>;
        if (typeof productId !== 'string' || !productId.trim() || productId.length > 255 ||
            typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000 ||
            (variationId != null && (typeof variationId !== 'string' || variationId.length > 255))) return { item, product: null };
        const product = await selectOne('products', { id: productId });
        return { item, product: product && !product.isDemo ? product : null };
    }));
};

const hydrateCart = async (cart: any) => {
    const resolved = await resolveCartItems(cart);
    const items = resolved.flatMap(({ item, product }) => product ? [{
        ...(item as Record<string, unknown>), product: visibleProductImages(product),
    }] : []);
    return { ...cart, items, unavailableItemsCount: resolved.length - items.length };
};

export const getCart = async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
        const cart = await getOrCreateCart(String(req.user._id));
        // Les produits supprimés ou de démo sont masqués sans réécrire le panier :
        // un simple GET ne doit jamais écraser une modification concurrente.
        return res.status(200).json(await hydrateCart(cart));
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la récupération du panier.' });
    }
};

// Action explicite du client : ne retirer que les références introuvables ou
// de démo. La version évite d'écraser une modification concurrente du panier.
export const removeUnavailableFromCart = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
    try {
        for (let attempt = 0; attempt < 5; attempt++) {
            const cart = await getOrCreateCart(String(req.user._id));
            if (cart.version === undefined || cart.version === null) throw new Error('Cart version migration missing');
            const resolved = await resolveCartItems(cart);
            const available = resolved.filter(({ product }) => product).map(({ item }) => item);
            if (available.length === resolved.length) return res.status(200).json(await hydrateCart(cart));
            const updated = (await updateRows('carts', { id: cart._id, version: cart.version }, { items: available }))[0];
            if (updated) return res.status(200).json(await hydrateCart(updated));
        }
        return res.status(409).json({ message: 'Le panier a été modifié simultanément. Réessayez.', code: 'CART_CONFLICT' });
    } catch {
        return res.status(500).json({ message: 'Impossible de retirer les articles indisponibles.' });
    }
};

export const updateCart = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
    const userId = String(req.user._id);
    const { productId, variationId, quantity, increment = false } = req.body || {};
    if (typeof productId !== 'string' || !productId.trim() || productId.length > 255 ||
        (variationId !== undefined && (typeof variationId !== 'string' || variationId.length > 255)) ||
        typeof increment !== 'boolean' || !Number.isInteger(quantity) || quantity < 0 || quantity > 1000 ||
        (increment && quantity === 0)) {
        return res.status(400).json({ message: 'Produit et quantité valide requis.' });
    }

    try {
        const product = await selectOne('products', { id: String(productId) });
        if (!product || product.isDemo) return res.status(404).json({ message: 'Produit non trouvé.' });

        const variationsValid = hasValidProductVariations(product.variations);
        // Même si le catalogue est corrompu, le client doit pouvoir retirer
        // une ligne déjà présente ; les ajouts, eux, restent bloqués.
        if (quantity > 0 && !variationsValid) {
            return res.status(409).json({ message: 'Les formats de ce produit sont à confirmer.', code: 'PRODUCT_VARIATION_INVALID' });
        }
        const variations = variationsValid ? product.variations : [];
        const variation = variationId
            ? variations.find((item: any) => item._id === variationId)
            : null;
        if (quantity > 0 && ((variations.length > 0 && !variationId) || (variationId && !variation))) {
            return res.status(400).json({ message: 'Veuillez choisir un format disponible.', code: 'PRODUCT_VARIATION_INVALID' });
        }

        // Le déclencheur SQL incrémente la version à chaque écriture, y compris
        // lors du checkout. Une comparaison atomique évite les ajouts perdus.
        for (let attempt = 0; attempt < 5; attempt++) {
            const cart = await getOrCreateCart(userId);
            if (cart.version === undefined || cart.version === null) throw new Error('Cart version migration missing');
            if (!Array.isArray(cart.items)) throw new Error('Cart items invalid');
            const items = [...cart.items];
            const index = items.findIndex((item: any) => item && typeof item === 'object' &&
                String(item.product) === String(productId) &&
                (variationId ? String(item.variationId) === String(variationId) : !item.variationId)
            );
            if (quantity === 0) {
                if (index >= 0) items.splice(index, 1);
            } else {
                const availableStock = readStockCount(variation ? variation.countInStock : product.countInStock);
                if (availableStock === null) {
                    return res.status(409).json({ message: 'La disponibilité de ce produit est à confirmer.', code: 'STOCK_UNAVAILABLE' });
                }
                const previousQuantity = index >= 0 ? items[index].quantity : 0;
                if (increment && index >= 0 && (!Number.isInteger(previousQuantity) || previousQuantity < 1 || previousQuantity > 1000)) {
                    return res.status(409).json({ message: 'Cette ligne du panier est invalide. Retirez-la avant de réessayer.', code: 'CART_ITEM_INVALID' });
                }
                const nextQuantity = increment && index >= 0 ? previousQuantity + quantity : quantity;
                if (nextQuantity > availableStock || nextQuantity > 1000) {
                    return res.status(400).json({ message: 'Stock insuffisant. Max: ' + Math.min(availableStock, 1000) });
                }
                if (index >= 0) items[index] = { ...items[index], quantity: nextQuantity };
                else items.push({ product: productId, variationId, quantity: nextQuantity });
            }

            const updated = (await updateRows('carts', { id: cart._id, version: cart.version }, { items }))[0];
            if (updated) return res.status(200).json(await hydrateCart(updated));
        }
        return res.status(409).json({ message: 'Le panier a été modifié simultanément. Réessayez.', code: 'CART_CONFLICT' });
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la mise à jour du panier.' });
    }
};

export const removeFromCart = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
    try {
        for (let attempt = 0; attempt < 5; attempt++) {
            const cart = await selectOne('carts', { userId: String(req.user._id) });
            if (!cart) return res.status(404).json({ message: 'Panier non trouvé.' });
            if (cart.version === undefined || cart.version === null) throw new Error('Cart version migration missing');
            if (!Array.isArray(cart.items)) throw new Error('Cart items invalid');
            // Conserver les entrées malformées : seul leur retrait explicite
            // doit les effacer, même lors de la suppression d'un autre produit.
            const items = cart.items.filter((item: unknown) =>
                !item || typeof item !== 'object' || Array.isArray(item) ||
                String((item as Record<string, unknown>).product) !== String(req.params.productId)
            );
            const updated = (await updateRows('carts', { id: cart._id, version: cart.version }, { items }))[0];
            if (updated) return res.status(200).json(await hydrateCart(updated));
        }
        return res.status(409).json({ message: 'Le panier a été modifié simultanément. Réessayez.', code: 'CART_CONFLICT' });
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la suppression.' });
    }
};

export const clearCart = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
    try {
        const cart = await selectOne('carts', { userId: String(req.user._id) });
        if (cart) await updateRows('carts', { id: cart._id }, { items: [] });
        return res.status(200).json({ message: 'Panier vidé.' });
    } catch {
        return res.status(500).json({ message: 'Erreur lors du nettoyage du panier.' });
    }
};
