import { callRpc, insertRow, selectOne, selectRows, updateRows, toApiRow } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { generateAndSaveInvoicePDF, generateInvoiceNumber } from '../utils/invoiceService';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../utils/emailService';
import { smsService } from '../utils/smsService';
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
    street: string;
    city: string;
    governorate?: string;
    postalCode: string;
    country: string;
  };
  /** Nom et téléphone réellement saisis par l'acheteur pour la livraison. */
  customerName?: string;
  customerPhone?: string;
  /** `standard` (frais éventuels) ou `express` (tarif express). */
  shippingMethod?: 'standard' | 'express';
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
        p_customer_name: orderData.customerName || null,
        p_customer_phone: orderData.customerPhone || null,
        p_shipping_method: orderData.shippingMethod || 'standard',
      });
      order = toApiRow(result);
    } catch (error: any) {
      if (error.code === 'INSUFFICIENT_STOCK' || String(error.message).includes('INSUFFICIENT_STOCK')) {
        throw errors.unprocessable('Stock insuffisant pour un ou plusieurs articles', 'INSUFFICIENT_STOCK');
      }
      if (String(error.message).includes('PRODUCT_NOT_FOUND')) {
        throw errors.notFound('Un produit de la commande est introuvable', 'PRODUCT_NOT_FOUND');
      }
      if (String(error.message).includes('INVALID_COUPON') || String(error.message).includes('COUPON_MINIMUM_NOT_MET')) {
        throw errors.badRequest('Code promo invalide ou conditions non remplies', 'INVALID_COUPON');
      }
      throw error;
    }

    // P2-5 : première ligne du journal. Volontairement non bloquant : une
    // commande créée ne doit pas échouer parce que l'historique est en retard.
    this.recordCreation(order._id).catch(error => logger.warn('Historique non initialisé', { orderId: order._id, error: error?.message }));
    this.generateInvoiceAsync(order).catch(error => logger.error('Invoice generation failed', { orderId: order._id, error: error.message }));
    this.sendConfirmationEmailAsync(order, userId).catch(error => logger.error('Order email failed', { orderId: order._id, error: error.message }));
    if (order.customerPhone) {
      this.sendConfirmationSMSAsync(order).catch(error => logger.error('Order SMS failed', { orderId: order._id, error: error.message }));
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
          total: order.total,
          discountApplied: order.discountApplied,
          shippingCost: Number(order.shippingCost ?? 0),
          shippingMethod: order.shippingMethod,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          shippingAddress: order.shippingAddress,
          paymentMethod: order.paymentMethod,
          trackingNumber: order.trackingNumber,
        },
        customer: {
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          // Le numéro saisi au tunnel prime : c'est celui que le livreur appelle.
          phone: order.customerPhone || user.phone,
        },
      });
      await updateRows('orders', { id: order._id }, { invoiceNumber, invoiceGeneratedAt: new Date().toISOString() });
    } catch (error) {
      logger.error('Failed to generate invoice', { orderId: order._id, error });
    }
  }

  /** P2-5 : première ligne d'historique, à la création de la commande. */
  async recordCreation(orderId: string): Promise<void> {
    await this.recordStatusChange(orderId, null, 'pending', 'system', 'Commande créée.');
  }

  private async sendConfirmationEmailAsync(order: any, userId: string): Promise<void> {
    const user = await selectOne('app_users', { id: userId }, 'id,email,first_name,last_name,phone');
    if (user) await sendOrderConfirmationEmail(order, user);
  }

  /**
   * P2-5 : journalise un changement de statut dans `order_status_history`.
   *
   * La table peut ne pas exister (migration 202612060006 non appliquée) : on
   * journalise l'incident et on continue — le statut de la commande, lui, a
   * bien été mis à jour. Faire échouer la transition parce que l'historique
   * n'est pas disponible bloquerait une opération métier réelle.
   */
  private async recordStatusChange(
    orderId: string,
    fromStatus: string | null,
    toStatus: string,
    changedBy: string,
    note?: string,
  ): Promise<void> {
    try {
      await insertRow('order_status_history', {
        orderId,
        fromStatus,
        toStatus,
        changedBy,
        note: note || null,
      });
    } catch (error: any) {
      logger.warn('Statut non journalisé (migration 202612060006 ?)', {
        orderId,
        error: error?.message,
      });
    }
  }

  /** Historique d'une commande, du plus récent au plus ancien. */
  async getStatusHistory(orderId: string): Promise<any[]> {
    try {
      return await selectRows('order_status_history', {
        filters: { orderId },
        order: 'created_at.desc',
        limit: 100,
      });
    } catch (error: any) {
      logger.warn('Historique indisponible (migration 202612060006 ?)', {
        orderId,
        error: error?.message,
      });
      return [];
    }
  }

  async updateOrderStatus(
    orderId: string,
    newStatus: string,
    notes?: string,
    changedBy = 'system',
  ): Promise<any> {
    const order = await selectOne('orders', { id: orderId });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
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
    // B-05 (audit Phase 1) : l'annulation restitue le stock (produit/variante)
    // et décrémente l'usage du coupon, via la RPC atomique cancel_order
    // (migration 202612060001). Fallback : simple mise à jour de statut si la
    // fonction n'existe pas encore en base (migration non appliquée).
    if (newStatus === 'cancelled') {
      try {
        const cancelled = await callRpc<Record<string, any>>('cancel_order', { p_order_id: orderId });
        const updated = toApiRow(cancelled);
        await this.recordStatusChange(orderId, order.status, 'cancelled', changedBy, notes);
        this.sendStatusUpdateEmailAsync(updated).catch(error => logger.error('Order status email failed', { orderId, error }));
        this.sendStatusUpdateSMSAsync(updated).catch(error => logger.error('Order status SMS failed', { orderId, error }));
        return updated;
      } catch (error: any) {
        if (error?.message?.includes('ORDER_NOT_CANCELLABLE')) {
          throw errors.badRequest('Commande déjà expédiée ou livrée : annulation impossible', 'ORDER_NOT_CANCELLABLE');
        }
        if (!/cancel_order|PGRST202|404/i.test(String(error?.message ?? ''))) {
          throw error;
        }
        logger.warn('cancel_order RPC unavailable, falling back to status update (apply migration 202612060001)', { orderId });
      }
    }
    const updated = (await updateRows('orders', { id: orderId, status: order.status }, {
      status: newStatus,
      ...(notes ? { notes } : {}),
    }))[0];
    if (!updated) throw errors.conflict('La commande a été modifiée entre-temps.', 'ORDER_CONFLICT');
    await this.recordStatusChange(orderId, order.status, newStatus, changedBy, notes);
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
    await smsService.sendOrderConfirmationSMS(order.customerPhone, order._id);
    const sent = { ...(order.smsNotificationsSent || {}), confirmed: true };
    await updateRows('orders', { id: order._id }, { smsNotificationsSent: sent });
  }

  private async sendStatusUpdateSMSAsync(order: any): Promise<void> {
    if (!order.customerPhone || order.smsNotificationsSent?.[order.status]) return;
    await smsService.sendOrderStatusSMS(order.customerPhone, order._id, order.status, order.trackingNumber);
    const sent = { ...(order.smsNotificationsSent || {}), [order.status]: true };
    await updateRows('orders', { id: order._id }, { smsNotificationsSent: sent });
  }

  async getUserOrders(userId: string, page = 1, limit = 10): Promise<{ orders: any[]; total: number; pages: number }> {
    const all = await selectRows('orders', { filters: { userId }, order: 'created_at.desc', limit: 1000 });
    const skip = (page - 1) * limit;
    const orders = await this.populateUsers(all.slice(skip, skip + limit));
    return { orders, total: all.length, pages: Math.ceil(all.length / limit) };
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
    filters: { status?: string; search?: string } = {}
  ): Promise<{ orders: any[]; total: number; pages: number }> {
    const all = await selectRows('orders', { order: 'created_at.desc', limit: 1000 });
    let rows = all;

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
    // P2-7 : `populateUsers` faisait une requête par commande affichée
    // (20 allers-retours par page). Une seule requête pour tous les comptes
    // de la page remplace ces N+1.
    const orders = search ? pageRows : await this.populateUsers(pageRows);
    return { orders, total: rows.length, pages: Math.max(1, Math.ceil(rows.length / limit)) };
  }

  private async populateUsers(orders: any[]): Promise<any[]> {
    const ids = [...new Set(orders.map(order => String(order.userId)).filter(Boolean))];
    if (ids.length === 0) return orders.map(order => ({ ...order, user: null }));

    const users = await selectRows('app_users', {
      filters: { id: { operator: 'in', value: ids.join(',') } },
      select: 'id,first_name,last_name,email',
      limit: ids.length,
    }).catch(() => []);

    const byId = new Map(users.map((user: any) => [String(user.id), user]));
    return orders.map(order => ({ ...order, user: byId.get(String(order.userId)) || null }));
  }
}

export const orderService = new OrderService();