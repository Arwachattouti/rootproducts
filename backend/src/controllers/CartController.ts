import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { insertRow, selectOne, updateRows } from '../db/supabaseRest';

const hydrateCart = async (cart: any) => {
    const items = await Promise.all((cart.items || []).map(async (item: any) => {
        const product = await selectOne('products', { id: String(item.product) });
        return product ? { ...item, product } : null;
    }));
    return { ...cart, items: items.filter(Boolean) };
};

export const getCart = async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
        let cart = await selectOne('carts', { userId: String(req.user._id) });
        if (!cart) cart = await insertRow('carts', { userId: req.user._id, items: [] });
        const hydrated = await hydrateCart(cart);
        if (hydrated.items.length !== (cart.items || []).length) {
            const cleanItems = hydrated.items.map((item: any) => ({
                product: item.product._id,
                variationId: item.variationId,
                quantity: item.quantity,
            }));
            cart = (await updateRows('carts', { id: cart._id }, { items: cleanItems }))[0] || cart;
            return res.status(200).json(await hydrateCart(cart));
        }
        return res.status(200).json(hydrated);
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la récupération du panier.' });
    }
};

export const updateCart = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
    const userId = String(req.user._id);
    const { productId, variationId, quantity } = req.body;
    if (!productId || !Number.isInteger(quantity)) {
        return res.status(400).json({ message: 'Produit et quantité valide requis.' });
    }

    try {
        const product = await selectOne('products', { id: String(productId) });
        if (!product) return res.status(404).json({ message: 'Produit non trouvé.' });

        let cart = await selectOne('carts', { userId });
        if (!cart) cart = await insertRow('carts', { userId, items: [] });

        const items = [...(cart.items || [])];
        const index = items.findIndex((item: any) =>
            String(item.product) === String(productId) &&
            (variationId ? String(item.variationId) === String(variationId) : !item.variationId)
        );
        const variation = variationId
            ? (product.variations || []).find((item: any) => String(item._id) === String(variationId))
            : null;
        const availableStock = variation ? Number(variation.countInStock) : Number(product.countInStock || 0);

        if (quantity <= 0) {
            if (index >= 0) items.splice(index, 1);
        } else {
            if (quantity > availableStock) {
                return res.status(400).json({ message: 'Stock insuffisant. Max: ' + availableStock });
            }
            if (index >= 0) items[index] = { ...items[index], quantity };
            else items.push({ product: productId, variationId, quantity });
        }

        const updated = (await updateRows('carts', { id: cart._id }, { items }))[0];
        return res.status(200).json(await hydrateCart(updated));
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la mise à jour du panier.' });
    }
};

export const removeFromCart = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(401).json({ message: 'Non autorisé' });
    try {
        const cart = await selectOne('carts', { userId: String(req.user._id) });
        if (!cart) return res.status(404).json({ message: 'Panier non trouvé.' });
        const items = (cart.items || []).filter((item: any) => String(item.product) !== String(req.params.productId));
        const updated = (await updateRows('carts', { id: cart._id }, { items }))[0];
        return res.status(200).json(await hydrateCart(updated));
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
