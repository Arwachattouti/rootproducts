import { Response } from 'express';
import mongoose from 'mongoose';
import OrderModel from '../models/OrderModel';
import UserModel from '../models/UserModel';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { logger } from '../utils/logger';
import { orderService } from '../services/OrderService';
import { errors } from '../middleware/AsyncHandler';
import { getPaginationParams, formatPaginatedResponse } from '../utils/PaginationHelper';
import { validateCreateOrder, validateUpdateOrderStatus } from '../validations/OrderValidation';
import { streamInvoicePDF } from '../utils/invoiceService';

/**
 * GET /api/v1/orders - Récupérer toutes les commandes (admin)
 * Avec pagination
 */
export const getAllOrders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { page, limit } = getPaginationParams(req);
    const { orders, total, pages } = await orderService.getAllOrders(page, limit);

    res.status(200).json(
        formatPaginatedResponse(orders, total, page, limit)
    );
};

/**
 * POST /api/v1/orders - Créer une nouvelle commande
 * Validation complète + transaction atomique
 */
export const createOrder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) {
        throw errors.unauthorized('Authentification requise');
    }

    // Valider les données
    const validation = validateCreateOrder(req.body);
    if (!validation.success) {
        const fieldErrors = validation.error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
        }));
        res.status(400).json({
            success: false,
            message: 'Données de commande invalides',
            errors: fieldErrors,
        });
        return;
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const order = await orderService.createOrder(
            req.user._id.toString(),
            validation.data,
            session
        );

        await session.commitTransaction();

        res.status(201).json({
            success: true,
            message: 'Commande créée avec succès',
            data: order,
        });
    } catch (error: any) {
        await session.abortTransaction();

        if (error.statusCode) {
            res.status(error.statusCode).json({
                success: false,
                message: error.message,
                code: error.code,
            });
        } else {
            throw error;
        }
    } finally {
        session.endSession();
    }
};

/**
 * GET /api/v1/orders/myorders - Récupérer ses propres commandes
 * Avec pagination
 */
export const getUserOrders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) {
        throw errors.unauthorized();
    }

    const { page, limit } = getPaginationParams(req);
    const { orders, total, pages } = await orderService.getUserOrders(
        req.user._id.toString(),
        page,
        limit
    );

    res.status(200).json(
        formatPaginatedResponse(orders, total, page, limit)
    );
};

/**
 * GET /api/v1/orders/:id - Récupérer une commande par ID
 * Vérifier que l'utilisateur est propriétaire ou admin
 */
export const getOrderById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) {
        throw errors.unauthorized();
    }

    const { id } = req.params;

    const order = await OrderModel.findById(id).populate('user', 'firstName lastName email');

    if (!order) {
        throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    }

    // Vérifier l'accès: propriétaire ou admin
    const isOwner = order.user._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
        throw errors.forbidden('Vous n\'avez pas accès à cette commande');
    }

    res.status(200).json({
        success: true,
        data: order,
    });
};

/**
 * PUT /api/v1/orders/:id/status - Mettre à jour le statut (admin)
 */
export const updateOrderStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { id } = req.params;

    // Valider les données
    const validation = validateUpdateOrderStatus(req.body);
    if (!validation.success) {
        res.status(400).json({
            success: false,
            message: 'Données invalides',
            errors: validation.error.errors,
        });
        return;
    }

    const { status, notes } = validation.data;

    const order = await orderService.updateOrderStatus(id, status, notes);

    res.status(200).json({
        success: true,
        message: 'Statut mis à jour',
        data: order,
    });
};

/**
 * DELETE /api/v1/orders/:id - Supprimer une commande (admin)
 */
export const deleteOrder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { id } = req.params;

    const order = await OrderModel.findByIdAndDelete(id);

    if (!order) {
        throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    }

    logger.info('Order deleted', { orderId: id });

    res.status(200).json({
        success: true,
        message: 'Commande supprimée',
        data: order,
    });
};

/**
 * GET /api/v1/orders/stats - Statistiques des commandes (admin)
 */
export const getAdminStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const stats = await OrderModel.aggregate([
        {
            $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                totalRevenue: { $sum: '$total' },
                averageOrderValue: { $avg: '$total' },
                pendingOrders: {
                    $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
                },
                confirmedOrders: {
                    $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
                },
                shippedOrders: {
                    $sum: { $cond: [{ $eq: ['$status', 'shipped'] }, 1, 0] },
                },
                deliveredOrders: {
                    $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] },
                },
                cancelledOrders: {
                    $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
                },
                paidOrders: { $sum: { $cond: [{ $eq: ['$isPaid', true] }, 1, 0] } },
            },
        },
    ]);

    const ordersByStatus = await OrderModel.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const dailyRevenue = await OrderModel.aggregate([
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                revenue: { $sum: '$total' },
                orders: { $sum: 1 },
            },
        },
        { $sort: { _id: -1 } },
        { $limit: 30 },
    ]);

    res.status(200).json({
        success: true,
        data: {
            overview: stats[0] || {},
            byStatus: ordersByStatus,
            dailyRevenue,
        },
    });
};

/**
 * GET /api/v1/orders/:id/invoice - Télécharger la facture PDF
 */
export const getOrderInvoice = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) {
        throw errors.unauthorized();
    }

    const { id } = req.params;

    const order = await OrderModel.findById(id).populate('user');

    if (!order) {
        throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    }

    // Vérifier l'accès
    const isOwner = order.user._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
        throw errors.forbidden('Accès refusé');
    }

    if (!order.invoiceNumber) {
        throw errors.badRequest(
            'Aucune facture générée pour cette commande',
            'NO_INVOICE'
        );
    }

    // Récupérer et servir le PDF
    const pdfStream = streamInvoicePDF(order.invoiceNumber);

    if (!pdfStream) {
        throw errors.notFound('Fichier de facture non trouvé', 'INVOICE_FILE_NOT_FOUND');
    }

    logger.info('Invoice downloaded', { orderId: id, invoiceNumber: order.invoiceNumber });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${order.invoiceNumber}.pdf"`);

    pdfStream.pipe(res);
};
