import mongoose from 'mongoose';
import OrderModel, { IOrder } from '../models/OrderModel';
import ProductModel from '../models/ProductModel';
import CouponModel from '../models/CouponModel';
import UserModel from '../models/UserModel';
import { logger } from '../utils/logger';
import { generateAndSaveInvoicePDF, generateInvoiceNumber } from '../utils/invoiceService';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../utils/emailService';
import { smsService } from '../utils/smsService';
import { inventoryService } from './InventoryService';
import { errors } from '../middleware/AsyncHandler';

/**
 * OrderService - Contient toute la logique métier pour les commandes
 * Séparé du contrôleur pour:
 * - Testabilité
 * - Réutilisabilité
 * - Maintenabilité
 */

interface OrderItem {
  product: string;
  quantity: number;
  price: number;
  name: string;
  image?: string;
  variationId?: string;
}

interface ShippingAddress {
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

interface CreateOrderDTO {
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  couponCode?: string;
  discountApplied?: number;
  idempotencyKey?: string;
}

export class OrderService {
  /**
   * Créer une commande avec vérification de stock atomique
   */
  async createOrder(
    userId: string,
    orderData: CreateOrderDTO,
    session?: mongoose.mongo.ClientSession
  ): Promise<IOrder> {
    const { items, shippingAddress, couponCode, idempotencyKey } = orderData;

    // 1. Vérifier idempotence (éviter les doublons)
    if (idempotencyKey) {
      const existingOrder = await OrderModel.findOne({
        idempotencyKey,
        user: userId,
      }).session(session || null);

      if (existingOrder) {
        logger.info('Duplicate order prevented with idempotency key', {
          userId,
          idempotencyKey,
        });
        return existingOrder;
      }
    }

    // 2. Valider et vérifier les stocks (ATOMIQUEMENT)
    const validatedItems = await this.validateAndPrepareItems(items, session);

    // 3. Déduire les stocks
    await this.deductStock(validatedItems, session);

    // 4. Appliquer le coupon si présent
    let discountApplied = 0;
    if (couponCode) {
      discountApplied = await this.applyCoupon(couponCode, userId, session);
    }

    // 5. Calculer le total
    const subtotal = validatedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const total = Math.max(0, subtotal - discountApplied);

    // 6. Créer la commande
    const user = await UserModel.findById(userId).session(session || null);

    const orderDoc = new OrderModel({
      user: userId,
      items: validatedItems,
      shippingAddress,
      total,
      discountApplied,
      idempotencyKey,
      status: 'pending',
      paymentStatus: 'pending',
      isPaid: false,
      customerPhone: user?.phone,
    });

    if (session) {
      orderDoc.$session(session);
    }

    const order = await orderDoc.save({ session: session || undefined });

    // 7. Générer la facture (asynchrone, ne bloque pas)
    this.generateInvoiceAsync(order).catch(err =>
      logger.error('Failed to generate invoice', { orderId: order._id, error: err.message })
    );

    // 8. Envoyer l'email de confirmation (asynchrone)
    this.sendConfirmationEmailAsync(order, userId).catch(err =>
      logger.error('Failed to send confirmation email', {
        orderId: order._id,
        error: err.message,
      })
    );

    // 9. Envoyer SMS de confirmation (asynchrone)
    if (user?.phone) {
      this.sendConfirmationSMSAsync(order).catch(err =>
        logger.error('Failed to send confirmation SMS', {
          orderId: order._id,
          error: err.message,
        })
      );
    }

    logger.info('Order created successfully', {
      orderId: order._id,
      userId,
      total,
      itemsCount: items.length,
    });

    return order;
  }

  /**
   * Valider les items et préparer les données
   */
  private async validateAndPrepareItems(
    items: OrderItem[],
    session?: mongoose.mongo.ClientSession
  ): Promise<any[]> {
    const validatedItems = [];

    for (const item of items) {
      // Récupérer le produit
      const product = await ProductModel.findById(item.product).session(session || null);

      if (!product) {
        throw errors.notFound(`Produit non trouvé: ${item.product}`, 'PRODUCT_NOT_FOUND');
      }

      // Déterminer le stock disponible
      let availableStock = product.countInStock || 0;

      if (item.variationId && product.variations?.length > 0) {
        const variation = product.variations.find(
          v => v._id?.toString() === item.variationId?.toString()
        );
        if (variation) {
          availableStock = variation.countInStock || 0;
        }
      }

      // Vérifier qu'il y a assez de stock
      if (item.quantity > availableStock) {
        throw errors.unprocessable(
          `Stock insuffisant pour ${product.name}: ${availableStock} disponible(s), ${item.quantity} demandé(s)`,
          'INSUFFICIENT_STOCK'
        );
      }

      validatedItems.push({
        product: product._id,
        name: product.name,
        quantity: item.quantity,
        price: item.price || product.price,
        image: product.images?.[0] || '',
        variationId: item.variationId,
      });
    }

    return validatedItems;
  }

  /**
   * Déduire les stocks ATOMIQUEMENT
   */
  private async deductStock(
    items: any[],
    session?: mongoose.mongo.ClientSession
  ): Promise<void> {
    for (const item of items) {
      if (item.variationId) {
        // Déduire d'une variation
        await ProductModel.findByIdAndUpdate(
          item.product,
          {
            $inc: {
              'variations.$[v].countInStock': -item.quantity,
            },
          },
          {
            arrayFilters: [{ 'v._id': item.variationId }],
            session: session || undefined,
          }
        );
      } else {
        // Déduire du stock principal
        await ProductModel.findByIdAndUpdate(
          item.product,
          { $inc: { countInStock: -item.quantity } },
          { session: session || undefined }
        );
      }

      // Vérifier les alertes de stock bas (asynchrone)
      inventoryService.checkAndCreateAlert(item.product).catch(err =>
        logger.error('Failed to check inventory alert', {
          productId: item.product,
          error: err.message,
        })
      );
    }
  }

  /**
   * Appliquer un coupon et vérifier sa validité
   */
  private async applyCoupon(
    couponCode: string,
    userId: string,
    session?: mongoose.mongo.ClientSession
  ): Promise<number> {
    const coupon = await CouponModel.findOne({
      code: couponCode.toUpperCase(),
      isActive: true,
      expiresAt: { $gt: new Date() },
    }).session(session || null);

    if (!coupon) {
      throw errors.notFound('Code coupon invalide ou expiré', 'INVALID_COUPON');
    }

    // Vérifier les limites d'utilisation
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
      throw errors.unprocessable('Ce coupon a atteint son maximum d\'utilisations', 'COUPON_EXHAUSTED');
    }

    // Vérifier l'utilisation par utilisateur
    if (coupon.maxUsesPerUser) {
      const userUseCount = await OrderModel.countDocuments({
        user: userId,
        couponCode: couponCode.toUpperCase(),
      }).session(session || null);

      if (userUseCount >= coupon.maxUsesPerUser) {
        throw errors.unprocessable('Vous avez déjà utilisé ce coupon', 'COUPON_USER_LIMIT_EXCEEDED');
      }
    }

    // Incrémenter le compteur d'utilisation
    await CouponModel.findByIdAndUpdate(
      coupon._id,
      { $inc: { usedCount: 1 } },
      { session: session || undefined }
    );

    return coupon.discountAmount || 0;
  }

  /**
   * Générer la facture PDF (asynchrone)
   */
  private async generateInvoiceAsync(order: IOrder): Promise<void> {
    try {
      const user = await UserModel.findById(order.user);
      if (!user) return;

      const invoiceNumber = generateInvoiceNumber(order._id.toString());

      // Générer et sauvegarder le PDF
      await generateAndSaveInvoicePDF({
        invoiceNumber,
        invoiceDate: new Date(),
        order: {
          _id: order._id.toString(),
          items: order.items,
          total: order.total,
          discountApplied: order.discountApplied,
          shippingAddress: order.shippingAddress,
          paymentMethod: order.paymentMethod,
          trackingNumber: order.trackingNumber,
        },
        customer: {
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
        },
      });

      // Mettre à jour la commande avec les infos de facture
      await OrderModel.findByIdAndUpdate(order._id, {
        invoiceNumber,
        invoiceGeneratedAt: new Date(),
      });
    } catch (error) {
      logger.error('Failed to generate invoice', { orderId: order._id, error });
    }
  }

  /**
   * Envoyer l'email de confirmation (asynchrone)
   */
  private async sendConfirmationEmailAsync(
    order: IOrder,
    userId: string
  ): Promise<void> {
    try {
      const user = await UserModel.findById(userId);
      if (!user) return;

      await sendOrderConfirmationEmail(order, user);
      logger.info('Order confirmation email sent', {
        orderId: order._id,
        email: user.email,
      });
    } catch (error) {
      logger.error('Failed to send confirmation email', {
        orderId: order._id,
        error,
      });
    }
  }

  /**
   * Mettre à jour le statut d'une commande
   */
  async updateOrderStatus(
    orderId: string,
    newStatus: string,
    notes?: string
  ): Promise<IOrder> {
    const order = await OrderModel.findById(orderId);

    if (!order) {
      throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    }

    // Valider la transition de statut
    const validTransitions: { [key: string]: string[] } = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['shipped', 'cancelled'],
      shipped: ['delivered'],
      delivered: [],
      cancelled: [],
    };

    if (!validTransitions[order.status as string]?.includes(newStatus)) {
      throw errors.badRequest(
        `Transition invalide: ${order.status} -> ${newStatus}`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    order.status = newStatus as any;
    if (notes) {
      order.notes = notes;
    }

    const updated = await order.save();

    // Envoyer email de notification (asynchrone)
    this.sendStatusUpdateEmailAsync(updated).catch(err =>
      logger.error('Failed to send status email', { orderId, error: err })
    );

    // Envoyer SMS de notification (asynchrone)
    this.sendStatusUpdateSMSAsync(updated).catch(err =>
      logger.error('Failed to send status SMS', { orderId, error: err })
    );

    logger.info('Order status updated', {
      orderId,
      newStatus,
    });

    return updated;
  }

  /**
   * Envoyer email de mise à jour de statut
   */
  private async sendStatusUpdateEmailAsync(order: IOrder): Promise<void> {
    try {
      const user = await UserModel.findById(order.user);
      if (!user) return;

      await sendOrderStatusEmail(order, user);
    } catch (error) {
      logger.error('Failed to send status email', { orderId: order._id, error });
    }
  }

  /**
   * Envoyer SMS de confirmation de commande
   */
  private async sendConfirmationSMSAsync(order: IOrder): Promise<void> {
    try {
      if (!order.customerPhone) return;

      await smsService.sendOrderConfirmationSMS(
        order.customerPhone,
        order._id.toString()
      );

      // Marquer comme envoyé
      await OrderModel.findByIdAndUpdate(order._id, {
        'smsNotificationsSent.confirmed': true,
      });
    } catch (error) {
      logger.error('Failed to send confirmation SMS', {
        orderId: order._id,
        error,
      });
    }
  }

  /**
   * Envoyer SMS de mise à jour de statut
   */
  private async sendStatusUpdateSMSAsync(order: IOrder): Promise<void> {
    try {
      if (!order.customerPhone) return;

      const statusField = order.status as keyof typeof order.smsNotificationsSent;

      // Éviter les envois en double
      if (order.smsNotificationsSent?.[statusField]) {
        return;
      }

      await smsService.sendOrderStatusSMS(
        order.customerPhone,
        order._id.toString(),
        order.status,
        order.trackingNumber
      );

      // Marquer comme envoyé
      await OrderModel.findByIdAndUpdate(order._id, {
        [`smsNotificationsSent.${order.status}`]: true,
      });
    } catch (error) {
      logger.error('Failed to send status SMS', {
        orderId: order._id,
        error,
      });
    }
  }

  /**
   * Obtenir les commandes d'un utilisateur avec pagination
   */
  async getUserOrders(
    userId: string,
    page: number = 1,
    limit: number = 10
  ): Promise<{ orders: IOrder[]; total: number; pages: number }> {
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      OrderModel.find({ user: userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'firstName lastName email'),
      OrderModel.countDocuments({ user: userId }),
    ]);

    return {
      orders,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Obtenir tous les ordres avec pagination (admin)
   */
  async getAllOrders(
    page: number = 1,
    limit: number = 20
  ): Promise<{ orders: IOrder[]; total: number; pages: number }> {
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      OrderModel.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'firstName lastName email'),
      OrderModel.countDocuments({}),
    ]);

    return {
      orders,
      total,
      pages: Math.ceil(total / limit),
    };
  }
}

// Export un singleton
export const orderService = new OrderService();
