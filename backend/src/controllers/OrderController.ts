import { Response } from 'express';
import { ZodIssue } from 'zod';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { logger } from '../utils/logger';
import { orderService } from '../services/OrderService';
import { errors } from '../middleware/AsyncHandler';
import { getPaginationParams, formatPaginatedResponse } from '../utils/PaginationHelper';
import { validateCreateOrder, validateUpdateOrderStatus } from '../validations/OrderValidation';
import { streamInvoicePDF } from '../utils/invoiceService';
import { deleteRows, selectOne, selectRows } from '../db/supabaseRest';
import { getRouteParam } from '../utils/RouteParams';

const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const;

export const getAllOrders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { page, limit } = getPaginationParams(req);
    const rawStatus = String(req.query.status || '').trim();
    const status = (ORDER_STATUSES as readonly string[]).includes(rawStatus) ? rawStatus : undefined;
    const search = String(req.query.search || '').trim().slice(0, 80) || undefined;

    const { orders, total } = await orderService.getAllOrders(page, limit, { status, search });
    res.status(200).json(formatPaginatedResponse(orders, total, page, limit));
};

export const createOrder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) throw errors.unauthorized('Authentification requise');
    const validation = validateCreateOrder(req.body);
    if (!validation.success) {
        const fieldErrors = validation.error.issues.map((err: ZodIssue) => ({ field: err.path.join('.'), message: err.message }));
        res.status(400).json({ success: false, message: 'Données de commande invalides', errors: fieldErrors });
        return;
    }
    try {
        const order = await orderService.createOrder(String(req.user._id), validation.data);
        res.status(201).json({ success: true, message: 'Commande créée avec succès', data: order });
    } catch (error: any) {
        if (error.statusCode) {
            res.status(error.statusCode).json({ success: false, message: error.message, code: error.code });
            return;
        }
        throw error;
    }
};

export const getUserOrders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) throw errors.unauthorized();
    const { page, limit } = getPaginationParams(req);
    const { orders, total } = await orderService.getUserOrders(String(req.user._id), page, limit);
    res.status(200).json(formatPaginatedResponse(orders, total, page, limit));
};

export const getOrderById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) throw errors.unauthorized();
    const id = getRouteParam(req, 'id');
    const order = await selectOne('orders', { id });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    const isOwner = String(order.userId) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') throw errors.forbidden('Vous n’avez pas accès à cette commande');
    const user = await selectOne('app_users', { id: order.userId }, 'id,first_name,last_name,email,phone');
    res.status(200).json({ success: true, data: { ...order, user } });
};

export const updateOrderStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const id = getRouteParam(req, 'id');
    const validation = validateUpdateOrderStatus(req.body);
    if (!validation.success) {
        res.status(400).json({ success: false, message: 'Données invalides', errors: validation.error.issues });
        return;
    }
    // P2-5 : l'auteur du changement est journalisé (identifiant admin, jamais
    // l'e-mail ni le nom).
    const changedBy = (req as any).user?._id || (req as any).user?.id || 'admin';
    const order = await orderService.updateOrderStatus(
      id,
      validation.data.status,
      validation.data.notes,
      String(changedBy),
    );
    res.status(200).json({ success: true, message: 'Statut mis à jour', data: order });
};

/**
 * GET /api/orders/:id/history — journal des changements de statut.
 * P2-5 : renvoie une liste vide si la migration n'est pas appliquée.
 */
export const getOrderStatusHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const id = getRouteParam(req, 'id');
    const order = await selectOne('orders', { id });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    const history = await orderService.getStatusHistory(id);
    res.status(200).json({ success: true, data: history });
};

export const deleteOrder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const id = getRouteParam(req, 'id');
    const order = await selectOne('orders', { id });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    await deleteRows('orders', { id });
    logger.info('Order deleted', { orderId: id });
    res.status(200).json({ success: true, message: 'Commande supprimée', data: order });
};

export const getAdminStats = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    const orders = await selectRows('orders', { limit: 1000 });
    const overview = {
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, order) => sum + Number(order.total || 0), 0),
        averageOrderValue: orders.length ? orders.reduce((sum, order) => sum + Number(order.total || 0), 0) / orders.length : 0,
        pendingOrders: orders.filter(order => order.status === 'pending').length,
        confirmedOrders: orders.filter(order => order.status === 'confirmed').length,
        shippedOrders: orders.filter(order => order.status === 'shipped').length,
        deliveredOrders: orders.filter(order => order.status === 'delivered').length,
        cancelledOrders: orders.filter(order => order.status === 'cancelled').length,
        paidOrders: orders.filter(order => order.isPaid).length,
    };
    const byStatus = Object.entries(orders.reduce((counts: Record<string, number>, order) => {
        counts[order.status] = (counts[order.status] || 0) + 1;
        return counts;
    }, {})).map(([status, count]) => ({ _id: status, count }));
    const byDate = new Map<string, { revenue: number; orders: number }>();
    for (const order of orders) {
        const date = new Date(order.createdAt).toISOString().slice(0, 10);
        const current = byDate.get(date) || { revenue: 0, orders: 0 };
        current.revenue += Number(order.total || 0);
        current.orders += 1;
        byDate.set(date, current);
    }
    const dailyRevenue = [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, 30)
        .map(([_id, value]) => ({ _id, ...value }));
    res.status(200).json({ success: true, data: { overview, byStatus, dailyRevenue } });
};

export const getOrderInvoice = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    if (!req.user) throw errors.unauthorized();
    const id = getRouteParam(req, 'id');
    const order = await selectOne('orders', { id });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    const isOwner = String(order.userId) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') throw errors.forbidden('Accès refusé');
    if (!order.invoiceNumber) throw errors.badRequest('Aucune facture générée pour cette commande', 'NO_INVOICE');
    const pdfStream = streamInvoicePDF(order.invoiceNumber);
    if (!pdfStream) throw errors.notFound('Fichier de facture non trouvé', 'INVOICE_FILE_NOT_FOUND');
    logger.info('Invoice downloaded', { orderId: id, invoiceNumber: order.invoiceNumber });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="' + order.invoiceNumber + '.pdf"');
    pdfStream.pipe(res);
};