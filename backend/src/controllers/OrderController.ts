import { Response } from 'express';
import mongoose from 'mongoose';
import OrderModel from '../models/OrderModel';
import ProductModel from '../models/ProductModel';
import UserModel from '../models/UserModel';
import VisitModel from '../models/VisitModel';
import { IMarketingData } from '../models/MarketingModel';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { logger } from '../utils/logger';
import CouponModel from '../models/CouponModel';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../utils/emailService';

export const getAllOrders = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const orders = await OrderModel.find({})
            .populate('user', 'id firstName lastName email')
            .sort({ createdAt: -1 });
        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({ message: 'Erreur lors de la récupération des commandes.' });
    }
};

export const createOrder = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Non authentifié.' });
    }

    const userId = req.user._id;
    const { items, shippingAddress, couponCode, discountApplied, idempotencyKey } = req.body;

    if (!items || items.length === 0) {
        return res.status(400).json({ message: 'Aucun article dans la commande.' });
    }

    if (!shippingAddress?.city) {
        return res.status(400).json({ message: 'Adresse de livraison requise.' });
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // ✅ 1. VÉRIFIER IDEMPOTENCE
        if (idempotencyKey) {
            const existingOrder = await OrderModel.findOne({
                idempotencyKey,
                user: userId
            } as any).session(session);

            if (existingOrder) {
                await session.commitTransaction();
                session.endSession();
                logger.info('Duplicate order prevented', { userId, idempotencyKey });
                return res.status(200).json({
                    success: true,
                    orderId: existingOrder._id,
                    message: 'Commande existante retournée'
                });
            }
        }

        // ✅ 2. VÉRIFIER & DÉDUIRE STOCKS ATOMIQUEMENT
        const validatedItems = [];

        for (const item of items) {
            const product = await ProductModel.findById(item.product).session(session);

            if (!product) {
                throw new Error(`Produit non trouvé: ${item.product}`);
            }

            let availableStock = product.countInStock || 0;

            if (item.variationId && product.variations?.length > 0) {
                const variation = product.variations.find(
                    v => v._id?.toString() === item.variationId?.toString()
                );
                if (variation) {
                    availableStock = variation.countInStock || 0;
                }
            }

            if (item.quantity > availableStock) {
                throw new Error(
                    `Stock insuffisant pour ${product.name}: ${availableStock} disponible(s), ${item.quantity} demandé(s)`
                );
            }

            validatedItems.push({
                ...item,
                productName: product.name,
                price: item.price || product.price
            });
        }

        // ✅ 3. DÉDUIRE LES STOCKS (ATOMIC)
        for (const item of validatedItems) {
            if (item.variationId) {
                await ProductModel.findByIdAndUpdate(
                    item.product,
                    {
                        $inc: { 'variations.$[v].countInStock': -item.quantity }
                    },
                    {
                        arrayFilters: [{ 'v._id': item.variationId }],
                        session,
                        new: true
                    }
                );
            } else {
                await ProductModel.findByIdAndUpdate(
                    item.product,
                    { $inc: { 'countInStock': -item.quantity } },
                    { session, new: true }
                );
            }
        }

        // ✅ 4. CRÉER LA COMMANDE
        const order = new OrderModel({
            user: userId,
            items: validatedItems.map(item => ({
                product: item.product,
                name: item.productName,
                quantity: item.quantity,
                price: item.price,
                image: item.image,
                variationId: item.variationId
            })),
            shippingAddress: {
                street: shippingAddress.address || shippingAddress.street || '',
                city: shippingAddress.city,
                postalCode: shippingAddress.postalCode,
                country: shippingAddress.country || 'Tunisie'
            },
            total: calculateOrderTotal(validatedItems, discountApplied),
            status: 'pending',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            couponCode,
            discountApplied,
            idempotencyKey
        });

        const createdOrder = await order.save({ session });

        // ✅ 5. CONSOMMER LE COUPON
        if (couponCode) {
            await CouponModel.findOneAndUpdate(
                { code: couponCode },
                { $inc: { usedCount: 1 } },
                { session }
            );
        }

        // ✅ 6. COMMIT TRANSACTION
        await session.commitTransaction();

        logger.info('Order created successfully', {
            orderId: createdOrder._id,
            userId,
            total: createdOrder.total,
            itemCount: validatedItems.length
        });

        // ✅ 7. SEND CONFIRMATION EMAIL (NON-BLOCKING)
        const user = await UserModel.findById(userId);
        if (user) {
            sendOrderConfirmationEmail(createdOrder, user).catch(err => {
                logger.error('Email send error (non-blocking)', { orderId: createdOrder._id, error: err.message });
            });
        }

        return res.status(201).json({
            success: true,
            orderId: createdOrder._id,
            message: 'Commande créée. Paiement à la livraison.'
        });

    } catch (error: any) {
        await session.abortTransaction();

        logger.error('Failed to create order', {
            userId: req.user?._id,
            error: error.message,
            stack: error.stack
        });

        return res.status(400).json({
            success: false,
            message: error.message || 'Erreur lors de la création de la commande.'
        });

    } finally {
        session.endSession();
    }
};

// Helper function to calculate total
function calculateOrderTotal(items: any[], discountApplied?: number): number {
    let total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    if (discountApplied && discountApplied > 0) {
        total = Math.max(0, total - discountApplied);
    }
    return total;
}

export const getUserOrders = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const userId = req.user!._id;

        const orders = await OrderModel.find({ user: userId as any }) 
            .populate('items.product', 'name price image')
            .sort({ createdAt: -1 });

        res.status(200).json(orders);
    } catch (error) {
        console.error('Erreur lors de la récupération des commandes utilisateur:', error);
        res.status(500).json({ message: 'Échec de la récupération des commandes.' });
    }
};

export const getOrderById = async (req: AuthenticatedRequest, res: Response) => {
    const orderId = req.params.id;

    try {
        const order = await OrderModel.findById(orderId)
            .populate('user', 'firstName lastName email') // Récupère le nom/email du client
            .populate('items.product', 'name price image');

        if (!order) {
            res.status(404).json({ message: 'Commande non trouvée.' });
            return;
        }

        // Vérification de sécurité : S'assurer que l'utilisateur est bien le propriétaire de la commande (ou un admin)
        if (order.user.toString() !== req.user!._id.toString() && req.user!.role !== 'admin') {
            res.status(403).json({ message: 'Non autorisé à accéder à cette commande.' });
            return;
        }

        res.status(200).json(order);

    } catch (error) {
        console.error('Erreur lors de la récupération de la commande:', error);
        res.status(500).json({ message: 'Échec de la récupération de la commande.' });
    }
};

export const getAdminStats = async (req: any, res: Response) => {
    try {
        const { range } = req.query;
        let days = 30;
        if (range === '7d') days = 7;
        else if (range === '90d') days = 90;
        else if (range === '1y') days = 365;

        const now = new Date();
        const startOfRange = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
        
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
        const startOfWeek = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000);

        // 1. CALCULS DES REVENUS (Exclut les annulations)
        const revenueAggregation = async (filter: any) => {
            const result = await OrderModel.aggregate([
                { $match: { ...filter, status: { $ne: 'cancelled' } } },
                { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } }
            ]);
            return result[0] || { total: 0, count: 0 };
        };

        const [revToday, revYesterday, revWeek, revRange] = await Promise.all([
            revenueAggregation({ createdAt: { $gte: startOfToday } }),
            revenueAggregation({ createdAt: { $gte: startOfYesterday, $lt: startOfToday } }),
            revenueAggregation({ createdAt: { $gte: startOfWeek } }),
            revenueAggregation({ createdAt: { $gte: startOfRange } })
        ]);

        // 2. TRAFIC & CONVERSION (Inclut anonymes)
        const getUniqueVisitors = async (filter: any) => {
            const visitors = await VisitModel.distinct('visitorId', filter);
            return visitors.length;
        };

        const [visitorsToday, visitorsRange] = await Promise.all([
            getUniqueVisitors({ timestamp: { $gte: startOfToday } }),
            getUniqueVisitors({ timestamp: { $gte: startOfRange } })
        ]);

        // 3. AUTRES MÉTRIQUES
        const totalCustomers = await UserModel.countDocuments({ role: 'customer' });
        const totalOverallRevenueRaw = await OrderModel.aggregate([
            { $match: { status: { $ne: 'cancelled' } } },
            { $group: { _id: null, total: { $sum: "$total" } } }
        ]);
        const totalOverallRevenue = totalOverallRevenueRaw[0]?.total || 0;

        // KPI CALCULÉS
        const avgOrderValue = revRange.count > 0 ? revRange.total / revRange.count : 0;
        const conversionRate = visitorsRange > 0 ? (revRange.count / visitorsRange) * 100 : 0;
        const ltv = totalCustomers > 0 ? totalOverallRevenue / totalCustomers : 0;

        // Marketing & Alertes
        const marketingData = await mongoose.model<IMarketingData>('Marketing').findOne({ date: startOfToday });
        const roas = marketingData?.roas || 0;
        const hourlyAbandoned = await OrderModel.countDocuments({ 
            createdAt: { $gte: new Date(Date.now() - 3600000) }, 
            status: 'pending' 
        });

        // Top Products & Categories (Période choisie)
        const [topProductsData, categoryStats] = await Promise.all([
            OrderModel.aggregate([
                { $match: { createdAt: { $gte: startOfRange }, status: { $ne: 'cancelled' } } },
                { $unwind: "$items" },
                { $group: { _id: "$items.product", name: { $first: "$items.name" }, sales: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } },
                { $sort: { sales: -1 } }, { $limit: 5 }
            ]),
            OrderModel.aggregate([
                { $match: { createdAt: { $gte: startOfRange }, status: { $ne: 'cancelled' } } },
                { $unwind: "$items" },
                { $lookup: { from: "products", localField: "items.product", foreignField: "_id", as: "p" } },
                { $unwind: "$p" },
                { $group: { _id: "$p.category", value: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } }
            ])
        ]);

        return res.status(200).json({
            revenueToday: revToday.total,
            revenueYesterday: revYesterday.total,
            revenueWeek: revWeek.total,
            totalOrdersToday: revToday.count,
            totalOrders: revRange.count,
            avgOrderValue,
            conversionRate: conversionRate > 100 ? 100 : conversionRate, // Cap à 100%
            newCustomers: await UserModel.countDocuments({ role: 'customer', createdAt: { $gte: startOfRange } }),
            ltv,
            visitorsToday,
            marketing: marketingData || { spend: 0, roas: 0, cpm: 0, ctr: 0, cpc: 0, cr: 0 },
            alerts: {
                badRoas: roas < 2.5,
                highAbandonment: hourlyAbandoned >= 5
            },
            recentOrders: (await OrderModel.find().sort({ createdAt: -1 }).limit(8).populate('user', 'firstName lastName')).map(o => ({
                id: o._id,
                user: { name: o.user ? `${(o.user as any).firstName} ${(o.user as any).lastName}` : "Anonyme" },
                createdAt: o.createdAt,
                total: o.total,
                status: o.status
            })),
            topProducts: topProductsData.map(p => ({ product: { _id: p._id, name: p.name }, sales: p.sales, revenue: p.revenue })),
            categoryDistribution: categoryStats.map(c => ({ name: c._id || "Autre", value: c.value })),
            abandonmentRate: (await OrderModel.countDocuments({ createdAt: { $gte: startOfRange }, status: 'cancelled' }) / (revRange.count || 1)) * 100,
            abandonedCarts: (await OrderModel.find({ status: 'pending', createdAt: { $lt: new Date(Date.now() - 30 * 60000) } }).populate('user', 'firstName lastName email phone').sort({ createdAt: -1 }).limit(10)).map(c => ({ id: c._id, user: c.user, total: c.total, date: c.createdAt }))
        });

    } catch (error: any) {
        console.error("Erreur Stats Admin:", error);
        return res.status(500).json({ message: 'Erreur lors du calcul des statistiques.', error: error.message });
    }
};
export const updateOrderStatus = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { status, trackingNumber, paymentStatus, notes } = req.body;
        const order = await OrderModel.findById(req.params.id).populate('user');

        if (order) {
            const oldStatus = order.status;

            // Si la commande passe à "cancelled" et n'y était pas déjà, on restaure le stock
            if (status && status === 'cancelled' && order.status !== 'cancelled') {
                for (const item of order.items) {
                    const product = await ProductModel.findById(item.product);
                    if (product) {
                        let variationFound = false;
                        if (product.variations && product.variations.length > 0) {
                            // FIX: Use variationId instead of price for matching
                            const variationIndex = product.variations.findIndex(
                                v => v._id?.toString() === (item as any).variationId?.toString()
                            );
                            if (variationIndex !== -1) {
                                product.variations[variationIndex].countInStock += item.quantity;
                                variationFound = true;
                            }
                        }
                        if (!variationFound) {
                            product.countInStock = (product.countInStock || 0) + item.quantity;
                        }
                        await product.save();
                    }
                }
            }

            // Update fields if provided
            if (status) order.status = status;
            if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;
            if (paymentStatus !== undefined) order.paymentStatus = paymentStatus;
            if (notes !== undefined) order.notes = notes;

            const updatedOrder = await order.save();

            // Send status update email (non-blocking)
            if (oldStatus !== status && order.user) {
                const statusesToNotify = ['confirmed', 'shipped', 'delivered'];
                if (statusesToNotify.includes(status)) {
                    sendOrderStatusEmail(updatedOrder, order.user, status).catch(err => {
                        logger.error('Email send error (non-blocking)', { orderId: updatedOrder._id, error: err.message });
                    });
                }
            }

            res.json(updatedOrder);
        } else {
            res.status(404).json({ message: 'Commande non trouvée.' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Échec de la mise à jour du statut.' });
    }
};
export const deleteOrder = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const order = await OrderModel.findById(req.params.id);

        if (order) {
            // Si la commande est supprimée et n'était ni annulée ni livrée, on restaure le stock
            if (order.status !== 'cancelled' && order.status !== 'delivered') {
                for (const item of order.items) {
                    const product = await ProductModel.findById(item.product);
                    if (product) {
                        let variationFound = false;
                        if (product.variations && product.variations.length > 0) {
                            // FIX: Use variationId instead of price for matching
                            const variationIndex = product.variations.findIndex(
                                v => v._id?.toString() === (item as any).variationId?.toString()
                            );
                            if (variationIndex !== -1) {
                                product.variations[variationIndex].countInStock += item.quantity;
                                variationFound = true;
                            }
                        }
                        if (!variationFound) {
                            product.countInStock = (product.countInStock || 0) + item.quantity;
                        }
                        await product.save();
                    }
                }
            }

            await order.deleteOne();
            res.json({ message: 'Commande supprimée avec succès.' });
        } else {
            res.status(404).json({ message: 'Commande non trouvée.' });
        }
    } catch (error) {
        console.error('Erreur lors de la suppression de la commande:', error);
        res.status(500).json({ message: 'Échec de la suppression de la commande.' });
    }
};