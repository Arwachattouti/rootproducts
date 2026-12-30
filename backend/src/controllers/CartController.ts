import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { insertRow, selectOne, updateRows } from '../db/supabaseRest';
import { visibleProductImages } from '../utils/productImages';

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

const hydrateCart = async (cart: any) => {
    const items = await Promise.all((cart.items || []).map(async (item: any) => {
        const product = await selectOne('products', { id: String(item.product) });
        return product && !product.isDemo ? { ...item, product: visibleProductImages(product) } : null;
    }));
    return { ...cart, items: items.filter(Boolean) };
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

        const variations = Array.isArray(product.variations) ? product.variations : [];
        const variation = variationId
            ? variations.find((item: any, i: number) => String(item._id || `${productId}-variation-${i + 1}`) === variationId)
            : null;
        if (quantity > 0 && ((variations.length > 0 && !variationId) || (variationId && !variation))) {
            return res.status(400).json({ message: 'Veuillez choisir un format disponible.', code: 'PRODUCT_VARIATION_INVALID' });
        }

        // Le déclencheur SQL incrémente la version à chaque écriture, y compris
        // lors du checkout. Une comparaison atomique évite les ajouts perdus.
        for (let attempt = 0; attempt < 5; attempt++) {
            const cart = await getOrCreateCart(userId);
            if (cart.version === undefined || cart.version === null) throw new Error('Cart version migration missing');
            const items = [...(cart.items || [])];
            const index = items.findIndex((item: any) =>
                String(item.product) === String(productId) &&
                (variationId ? String(item.variationId) === String(variationId) : !item.variationId)
            );
            if (quantity === 0) {
                if (index >= 0) items.splice(index, 1);
            } else {
                const availableStock = variation ? Number(variation.countInStock || 0) : Number(product.countInStock || 0);
                const nextQuantity = increment && index >= 0 ? Number(items[index].quantity || 0) + quantity : quantity;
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
            const items = (cart.items || []).filter((item: any) => String(item.product) !== String(req.params.productId));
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
