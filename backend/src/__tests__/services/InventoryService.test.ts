/**
 * InventoryService Unit Tests
 */

import { InventoryService } from '../../services/InventoryService';
import ProductModel from '../../models/ProductModel';
import InventoryAlertModel from '../../models/InventoryAlertModel';

jest.mock('../../models/ProductModel');
jest.mock('../../models/InventoryAlertModel');

describe('InventoryService', () => {
  let inventoryService: InventoryService;

  beforeEach(() => {
    inventoryService = new InventoryService();
    jest.clearAllMocks();
  });

  describe('checkAndCreateAlert', () => {
    it('should create low stock alert when stock below threshold', async () => {
      const mockProduct = {
        _id: 'prod-1',
        name: 'Product 1',
        countInStock: 5,
        alertThreshold: 10,
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);
      (InventoryAlertModel.findOne as jest.Mock).mockResolvedValue(null);

      const mockAlert = {
        _id: 'alert-1',
        product: 'prod-1',
        currentStock: 5,
        alertThreshold: 10,
        alertType: 'low_stock',
        severity: 'medium',
        save: jest.fn().mockResolvedValue({ _id: 'alert-1' }),
      };

      (InventoryAlertModel.prototype.constructor as jest.Mock).mockImplementation(() => mockAlert);

      await inventoryService.checkAndCreateAlert('prod-1');

      expect(InventoryAlertModel).toHaveBeenCalled();
      expect(mockAlert.save).toHaveBeenCalled();
    });

    it('should create out of stock alert when stock is 0', async () => {
      const mockProduct = {
        _id: 'prod-1',
        name: 'Product 1',
        countInStock: 0,
        alertThreshold: 10,
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);
      (InventoryAlertModel.findOne as jest.Mock).mockResolvedValue(null);

      const mockAlert = {
        product: 'prod-1',
        currentStock: 0,
        alertType: 'out_of_stock',
        severity: 'high',
        save: jest.fn().mockResolvedValue({}),
      };

      (InventoryAlertModel.prototype.constructor as jest.Mock).mockImplementation(() => mockAlert);

      await inventoryService.checkAndCreateAlert('prod-1');

      expect(mockAlert.alertType).toBe('out_of_stock');
      expect(mockAlert.severity).toBe('high');
    });

    it('should update existing alert instead of creating new one', async () => {
      const mockProduct = {
        _id: 'prod-1',
        countInStock: 3,
        alertThreshold: 10,
      };

      const existingAlert = {
        product: 'prod-1',
        currentStock: 5,
        severity: 'medium',
        save: jest.fn().mockResolvedValue({}),
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);
      (InventoryAlertModel.findOne as jest.Mock).mockResolvedValue(existingAlert);

      await inventoryService.checkAndCreateAlert('prod-1');

      expect(existingAlert.currentStock).toBe(3);
      expect(existingAlert.save).toHaveBeenCalled();
    });

    it('should not create alert if stock is above threshold', async () => {
      const mockProduct = {
        _id: 'prod-1',
        countInStock: 20,
        alertThreshold: 10,
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      await inventoryService.checkAndCreateAlert('prod-1');

      expect(InventoryAlertModel.findOne).not.toHaveBeenCalled();
    });

    it('should handle non-existent product gracefully', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        inventoryService.checkAndCreateAlert('invalid-id')
      ).resolves.not.toThrow();
    });
  });

  describe('getUnacknowledgedAlerts', () => {
    it('should retrieve unacknowledged alerts', async () => {
      const mockAlerts = [
        {
          _id: 'alert-1',
          product: { name: 'Product 1' },
          alertType: 'low_stock',
          acknowledged: false,
        },
      ];

      (InventoryAlertModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue(mockAlerts),
          }),
        }),
      });

      const result = await inventoryService.getUnacknowledgedAlerts(50);

      expect(result).toEqual(mockAlerts);
      expect(result[0].acknowledged).toBe(false);
    });

    it('should return empty array when no alerts', async () => {
      (InventoryAlertModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([]),
        }),
      });

      const result = await inventoryService.getUnacknowledgedAlerts(50);

      expect(result).toEqual([]);
    });
  });

  describe('getAlertsBySeverity', () => {
    it('should retrieve alerts by severity level', async () => {
      const mockAlerts = [
        { _id: 'alert-1', severity: 'high', acknowledged: false },
      ];

      (InventoryAlertModel.find as jest.Mock).mockResolvedValue(mockAlerts);

      const result = await inventoryService.getAlertsBySeverity('high');

      expect(result).toEqual(mockAlerts);
      expect(InventoryAlertModel.find).toHaveBeenCalledWith({
        severity: 'high',
        acknowledged: false,
      });
    });
  });

  describe('acknowledgeAlert', () => {
    it('should mark alert as acknowledged', async () => {
      const mockAlert = {
        _id: 'alert-1',
        acknowledged: false,
        save: jest.fn().mockResolvedValue({
          _id: 'alert-1',
          acknowledged: true,
        }),
      };

      (InventoryAlertModel.findById as jest.Mock).mockResolvedValue(mockAlert);

      const result = await inventoryService.acknowledgeAlert('alert-1');

      expect(result).toBeDefined();
      expect(result?.acknowledged).toBe(true);
      expect(mockAlert.save).toHaveBeenCalled();
    });

    it('should throw error for non-existent alert', async () => {
      (InventoryAlertModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        inventoryService.acknowledgeAlert('invalid-id')
      ).rejects.toThrow();
    });
  });

  describe('getInventoryStats', () => {
    it('should return inventory statistics', async () => {
      (ProductModel.countDocuments as jest.Mock)
        .mockResolvedValueOnce(100) // total products
        .mockResolvedValueOnce(10)  // low stock
        .mockResolvedValueOnce(2);  // out of stock

      (InventoryAlertModel.countDocuments as jest.Mock)
        .mockResolvedValueOnce(3)   // unacknowledged alerts
        .mockResolvedValueOnce(1);  // high severity

      const result = await inventoryService.getInventoryStats();

      expect(result.totalProducts).toBe(100);
      expect(result.outOfStock).toBe(2);
      expect(result.lowStock).toBe(10);
      expect(result.pendingAlerts).toBe(3);
      expect(result.acknowledgedAlerts).toBe(1);
    });
  });

  describe('resolveAlert', () => {
    it('should mark alert as resolved', async () => {
      const mockAlert = {
        _id: 'alert-1',
        acknowledged: false,
        save: jest.fn().mockResolvedValue({}),
      };

      (InventoryAlertModel.findById as jest.Mock).mockResolvedValue(mockAlert);

      await inventoryService.resolveAlert('alert-1');

      expect(mockAlert.acknowledged).toBe(true);
      expect(mockAlert.save).toHaveBeenCalled();
    });
  });
});
