import { callRpc, selectOne, selectRows, updateRows, toApiRow } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { generateAndSaveInvoicePDF, generateInvoiceNumber } from '../utils/invoiceService';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../utils/emailService';
import { smsService } from '../utils/smsService';
import { formatOrderReference } from '../utils/orderReference';
import { errors } from '../middleware/AsyncHandler';

interface OrderItem {
  product: string;
  quantity: number;
  price?: number;
  name?: string;
  image?: string;
  variationId?: string;
}
interface CreateOrderDTO {
  items: OrderItem[];
  shippingAddress: {
    street: string; city: string; postalCode: string; country: string;
    firstName?: string; lastName?: string; email?: string; phone?: string;
  };
  couponCode?: string;
  idempotencyKey?: string;
}

export class OrderService {
  async createOrder(userId: string, orderData: CreateOrderDTO): Promise<any> {
    let order: any;
    try {
      const result = await callRpc<Record<string, any>>('create_order', {
        p_user_id: userId,
        p_items: orderData.items.map(item => ({
          product: item.product,
          quantity: item.quantity,
          variationId: item.variationId || null,
        })),
        p_shipping_address: orderData.shippingAddress,
        p_coupon_code: orderData.couponCode || null,
        p_idempotency_key: orderData.idempotencyKey || null,
      });
      order = toApiRow(result);
    } catch (error: any) {
      if (error.code === 'INSUFFICIENT_STOCK' || String(error.message).includes('INSUFFICIENT_STOCK')) {
        throw errors.unprocessable('Stock insuffisant pour un ou plusieurs articles', 'INSUFFICIENT_STOCK');
      }
      if (String(error.message).includes('PRODUCT_NOT_FOUND')) {
        throw errors.notFound('Un produit de la commande est introuvable', 'PRODUCT_NOT_FOUND');
      }
      if (String(error.message).includes('PRODUCT_VARIATION')) {
        throw errors.badRequest('Le format choisi est indisponible. Vérifiez votre panier.', 'PRODUCT_VARIATION_INVALID');
      }
      if (String(error.message).includes('INVALID_QUANTITY')) {
        throw errors.badRequest('La quantité d’un article est invalide.', 'INVALID_QUANTITY');
      }
      if (String(error.message).includes('ORDER_IDEMPOTENCY_CONFLICT')) {
        throw errors.conflict('Une tentative précédente peut déjà avoir été enregistrée. Consultez vos commandes avant de recommencer.', 'ORDER_IDEMPOTENCY_CONFLICT');
      }
      if (String(error.message).includes('INVALID_COUPON') || String(error.message).includes('COUPON_MINIMUM_NOT_MET')) {
        throw errors.badRequest('Code promo invalide ou conditions non remplies', 'INVALID_COUPON');
      }
      throw error;
    }

    // Une réponse perdue peut être rejouée avec la même clé. Ne pas renvoyer
    // d'e-mail/SMS ni régénérer la facture pour cette commande déjà traitée.
    if (!order.wasReplayed) {
      this.generateInvoiceAsync(order).catch(error => logger.error('Invoice generation failed', { orderId: order._id, error: error.message }));
      this.sendConfirmationEmailAsync(order, userId).catch(error => logger.error('Order email failed', { orderId: order._id, error: error.message }));
      if (order.customerPhone) {
        this.sendConfirmationSMSAsync(order).catch(error => logger.error('Order SMS failed', { orderId: order._id, error: error.message }));
      }
    }
    logger.info('Order created through Supabase', { orderId: order._id, userId, total: order.total });
    return order;
  }

  private async generateInvoiceAsync(order: any): Promise<void> {
    try {
      const user = await selectOne('app_users', { id: order.userId }, 'id,first_name,last_name,email,phone');
      if (!user) return;
      const invoiceNumber = generateInvoiceNumber(order._id);
      await generateAndSaveInvoicePDF({
        invoiceNumber,
        invoiceDate: new Date(),
        order: {
          _id: order._id,
          items: order.items,
          total: Number(order.total),
          discountApplied: Number(order.discountApplied || 0),
          shippingCost: Number(order.shippingCost || 0),
          shippingAddress: order.shippingAddress,
          paymentMethod: order.paymentMethod,
          trackingNumber: order.trackingNumber,
        },
        customer: {
          firstName: order.shippingAddress?.firstName || user.firstName,
          lastName: order.shippingAddress?.lastName || user.lastName,
          email: order.shippingAddress?.email || user.email,
          phone: order.customerPhone || user.phone,
        },
      });
      await updateRows('orders', { id: order._id }, { invoiceNumber, invoiceGeneratedAt: new Date().toISOString() });
    } catch (error) {
      logger.error('Failed to generate invoice', { orderId: order._id, error });
    }
  }

  private async sendConfirmationEmailAsync(order: any, userId: string): Promise<void> {
    const user = await selectOne('app_users', { id: userId }, 'id,email,first_name,last_name,phone');
    if (user) await sendOrderConfirmationEmail(order, {
      ...user,
      firstName: order.shippingAddress?.firstName || user.firstName,
      lastName: order.shippingAddress?.lastName || user.lastName,
      email: order.shippingAddress?.email || user.email,
      phone: order.customerPhone || user.phone,
    });
  }

  async updateOrderStatus(orderId: string, newStatus: string, notes?: string): Promise<any> {
    const order = await selectOne('orders', { id: orderId });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    if (order.isDemo) throw errors.badRequest('Commande de démonstration : ne pas expédier ni modifier son statut.', 'DEMO_ORDER');
    const transitions: Record<string, string[]> = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['shipped', 'cancelled'],
      shipped: ['delivered'],
      delivered: [],
      cancelled: [],
    };
    if (!transitions[order.status]?.includes(newStatus)) {
      throw errors.badRequest('Transition de statut invalide', 'INVALID_STATUS_TRANSITION');
    }
    // L'annulation, le stock et le coupon doivent être modifiés dans la même
    // transaction. Ne jamais marquer « annulée » sans restituer le stock.
    if (newStatus === 'cancelled') {
      try {
        const cancelled = await callRpc<Record<string, any>>('cancel_order', { p_order_id: orderId });
        const updated = toApiRow(cancelled);
        this.sendStatusUpdateEmailAsync(updated).catch(error => logger.error('Order status email failed', { orderId, error }));
        this.sendStatusUpdateSMSAsync(updated).catch(error => logger.error('Order status SMS failed', { orderId, error }));
        return updated;
      } catch (error: any) {
        if (error?.message?.includes('ORDER_NOT_CANCELLABLE')) {
          throw errors.badRequest('Commande déjà expédiée ou livrée : annulation impossible', 'ORDER_NOT_CANCELLABLE');
        }
        if (error?.message?.includes('CANCEL_VARIATION_UNAVAILABLE')) {
          throw errors.conflict('Le format commandé a changé. Vérifiez le stock avant d’annuler.', 'CANCEL_VARIATION_UNAVAILABLE');
        }
        if (error?.message?.includes('DEMO_ORDER')) {
          throw errors.badRequest('Commande de démonstration : ne pas modifier son statut.', 'DEMO_ORDER');
        }
        if (error?.code === 'PGRST202' || /cancel_order/i.test(String(error?.message ?? ''))) {
          logger.error('cancel_order RPC unavailable; cancellation not applied', { orderId });
          throw errors.internalServer('Annulation momentanément indisponible. Réessayez plus tard.', 'CANCELLATION_UNAVAILABLE');
        }
        throw error;
      }
    }
    const updated = (await updateRows('orders', { id: orderId, status: order.status }, {
      status: newStatus,
      ...(notes ? { notes } : {}),
    }))[0];
    if (!updated) throw errors.conflict('La commande a été modifiée entre-temps.', 'ORDER_CONFLICT');
    this.sendStatusUpdateEmailAsync(updated).catch(error => logger.error('Order status email failed', { orderId, error }));
    this.sendStatusUpdateSMSAsync(updated).catch(error => logger.error('Order status SMS failed', { orderId, error }));
    return updated;
  }

  private async sendStatusUpdateEmailAsync(order: any): Promise<void> {
    const user = await selectOne('app_users', { id: order.userId }, 'id,email,first_name,last_name,phone');
    if (user) await sendOrderStatusEmail(order, user, order.status);
  }

  private async sendConfirmationSMSAsync(order: any): Promise<void> {
    if (!order.customerPhone) return;
    await smsService.sendOrderConfirmationSMS(order.customerPhone, order._id, order.orderNumber);
    const sent = { ...(order.smsNotificationsSent || {}), confirmed: true };
    await updateRows('orders', { id: order._id }, { smsNotificationsSent: sent });
  }

  private async sendStatusUpdateSMSAsync(order: any): Promise<void> {
    if (!order.customerPhone || order.smsNotificationsSent?.[order.status]) return;
    await smsService.sendOrderStatusSMS(order.customerPhone, order._id, order.status, order.trackingNumber, order.orderNumber);
    const sent = { ...(order.smsNotificationsSent || {}), [order.status]: true };
    await updateRows('orders', { id: order._id }, { smsNotificationsSent: sent });
  }

  async getUserOrders(userId: string, page = 1, limit = 10): Promise<{ orders: any[]; total: number; pages: number }> {
    const all = await selectRows('orders', { filters: { userId, isDemo: false }, order: 'created_at.desc', limit: 1000 });
    const realOrders = all.filter(order => !order.isDemo);
    const skip = (page - 1) * limit;
    const orders = await this.populateUsers(realOrders.slice(skip, skip + limit));
    return { orders, total: realOrders.length, pages: Math.ceil(realOrders.length / limit) };
  }

  /**
   * Liste des commandes pour le back-office.
   *
   * `status` et `search` filtrent côté serveur : la pagination porte donc sur
   * le résultat filtré (sans quoi « page 2 des commandes annulées » serait
   * incohérent). `search` porte sur la référence de commande et sur le
   * prénom/nom/e-mail du client, une fois les comptes résolus.
   */
  async getAllOrders(
    page = 1,
    limit = 20,
    filters: { status?: string; search?: string; kind?: 'real' | 'demo' | 'all' } = {}
  ): Promise<{ orders: any[]; total: number; pages: number }> {
    const kind = filters.kind || 'real';
    const all = await selectRows('orders', {
      ...(kind === 'all' ? {} : { filters: { isDemo: kind === 'demo' } }),
      order: 'created_at.desc',
      limit: 1000,
    });
    // Défense supplémentaire si une source de données ne filtre pas les lignes.
    let rows = kind === 'all' ? all : all.filter(order => Boolean(order.isDemo) === (kind === 'demo'));

    if (filters.status) {
      rows = rows.filter(order => String(order.status) === filters.status);
    }

    const search = (filters.search || '').trim().toLowerCase();
    if (search) {
      const withUsers = await this.populateUsers(rows);
      rows = withUsers.filter(order => {
        const reference = String(order.id || order._id || '').toLowerCase();
        const haystack = [
          reference,
          order.orderNumber,
          formatOrderReference(order.orderNumber, order.isDemo),
          order.user?.firstName,
          order.user?.lastName,
          order.user?.email,
        ]
          .filter(Boolean)
          .map((value: unknown) => String(value).toLowerCase())
          .join(' ');
        return haystack.includes(search);
      });
    }

    const skip = (page - 1) * limit;
    const pageRows = rows.slice(skip, skip + limit);
    const orders = search ? pageRows : await this.populateUsers(pageRows);
    return { orders, total: rows.length, pages: Math.max(1, Math.ceil(rows.length / limit)) };
  }

  private async populateUsers(orders: any[]): Promise<any[]> {
    return Promise.all(orders.map(async order => {
      const user = await selectOne('app_users', { id: order.userId }, 'id,first_name,last_name,email');
      return { ...order, user };
    }));
  }
}

export const orderService = new OrderService();