import ProductModel from '../models/ProductModel';
import InventoryAlertModel, { IInventoryAlert } from '../models/InventoryAlertModel';
import { logger } from '../utils/logger';
import { sendLowStockAlertEmail } from '../utils/emailService';

/**
 * Inventory Service - Gestion du stock et des alertes
 * Surveille le stock des produits et génère des alertes
 */

export class InventoryService {
  /**
   * Vérifier et créer une alerte si stock bas
   * Appelé après chaque vente
   */
  async checkAndCreateAlert(productId: string): Promise<void> {
    try {
      const product = await ProductModel.findById(productId);
      if (!product) return;

      const alertThreshold = product.alertThreshold || 10;
      const currentStock = product.countInStock || 0;

      // Déterminer le type et la sévérité d'alerte
      let alertType: 'low_stock' | 'out_of_stock' | null = null;
      let severity: 'low' | 'medium' | 'high' = 'medium';

      if (currentStock === 0) {
        alertType = 'out_of_stock';
        severity = 'high';
      } else if (currentStock > 0 && currentStock <= alertThreshold) {
        alertType = 'low_stock';
        severity = currentStock <= alertThreshold / 2 ? 'high' : 'medium';
      }

      if (!alertType) return;

      // Vérifier qu'une alerte similaire non-traitée n'existe pas
      const existingAlert = await InventoryAlertModel.findOne({
        product: productId,
        alertType,
        acknowledged: false,
      } as any);

      if (existingAlert) {
        // Mettre à jour l'alerte existante
        existingAlert.currentStock = currentStock;
        existingAlert.severity = severity;
        await existingAlert.save();
        return;
      }

      // Créer une nouvelle alerte
      const alert = new InventoryAlertModel({
        product: productId,
        currentStock,
        alertThreshold,
        alertType,
        severity,
      });

      await alert.save();

      logger.warn('Inventory alert created', {
        productId,
        productName: product.name,
        currentStock,
        alertType,
        severity,
      });

      // Envoyer email d'alerte (asynchrone)
      this.sendLowStockEmailAsync(product, alert).catch(err =>
        logger.error('Failed to send low stock email', { productId, error: err })
      );
    } catch (error) {
      logger.error('Failed to check inventory', { productId, error });
    }
  }

  /**
   * Obtenir toutes les alertes non traitées (admin)
   */
  async getUnacknowledgedAlerts(limit: number = 50): Promise<IInventoryAlert[]> {
    return InventoryAlertModel.find({ acknowledged: false })
      .sort({ severity: -1, createdAt: -1 })
      .limit(limit)
      .populate('product', 'name sku countInStock');
  }

  /**
   * Obtenir les alertes par sévérité
   */
  async getAlertsBySeverity(
    severity: 'low' | 'medium' | 'high'
  ): Promise<IInventoryAlert[]> {
    return InventoryAlertModel.find({
      severity,
      acknowledged: false,
    })
      .sort({ createdAt: -1 })
      .populate('product', 'name sku countInStock');
  }

  /**
   * Marquer une alerte comme traitée (admin)
   */
  async acknowledgeAlert(
    alertId: string,
    userId?: string,
    notes?: string
  ): Promise<IInventoryAlert | null> {
    return InventoryAlertModel.findByIdAndUpdate(
      alertId,
      {
        acknowledged: true,
        acknowledgedBy: userId,
        acknowledgedAt: new Date(),
        notes,
      },
      { new: true }
    );
  }

  /**
   * Résoudre une alerte (stock a été réapprovisionné)
   */
  async resolveAlert(alertId: string): Promise<IInventoryAlert | null> {
    return InventoryAlertModel.findByIdAndUpdate(
      alertId,
      {
        resolvedAt: new Date(),
        acknowledged: true,
      },
      { new: true }
    );
  }

  /**
   * Obtenir les produits en rupture de stock
   */
  async getOutOfStockProducts(): Promise<any[]> {
    return ProductModel.find({ countInStock: 0 })
      .select('_id name sku category')
      .lean();
  }

  /**
   * Obtenir les produits en stock faible
   */
  async getLowStockProducts(threshold?: number): Promise<any[]> {
    const alertThreshold = threshold || 10;
    return ProductModel.find({
      $and: [
        { countInStock: { $gt: 0 } },
        { countInStock: { $lte: alertThreshold } },
      ],
    })
      .select('_id name sku category countInStock alertThreshold')
      .lean();
  }

  /**
   * Obtenir les statistiques d'inventaire
   */
  async getInventoryStats(): Promise<{
    totalProducts: number;
    totalStock: number;
    outOfStock: number;
    lowStock: number;
    pendingAlerts: number;
    acknowledgedAlerts: number;
    averageStockLevel: number;
  }> {
    const [
      products,
      outOfStock,
      lowStock,
      pendingAlerts,
      acknowledgedAlerts,
    ] = await Promise.all([
      ProductModel.find().select('countInStock'),
      ProductModel.countDocuments({ countInStock: 0 }),
      ProductModel.countDocuments({
        countInStock: { $gt: 0, $lte: 10 },
      }),
      InventoryAlertModel.countDocuments({ acknowledged: false }),
      InventoryAlertModel.countDocuments({ acknowledged: true }),
    ]);

    const totalStock = products.reduce(
      (sum, p) => sum + (p.countInStock || 0),
      0
    );
    const averageStockLevel =
      products.length > 0 ? totalStock / products.length : 0;

    return {
      totalProducts: products.length,
      totalStock,
      outOfStock,
      lowStock,
      pendingAlerts,
      acknowledgedAlerts,
      averageStockLevel: Math.round(averageStockLevel * 100) / 100,
    };
  }

  /**
   * Envoyer email d'alerte de stock bas (asynchrone)
   */
  private async sendLowStockEmailAsync(product: any, alert: IInventoryAlert): Promise<void> {
    try {
      await sendLowStockAlertEmail(product, alert);
      logger.info('Low stock alert email sent', {
        productId: product._id,
        productName: product.name,
      });
    } catch (error) {
      logger.error('Failed to send low stock email', {
        productId: product._id,
        error,
      });
    }
  }
}

export const inventoryService = new InventoryService();
