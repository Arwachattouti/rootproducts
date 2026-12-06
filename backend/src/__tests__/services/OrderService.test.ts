/**
 * OrderService Unit Tests
 */

import { OrderService } from '../../services/OrderService';
import OrderModel from '../../models/OrderModel';
import ProductModel from '../../models/ProductModel';
import UserModel from '../../models/UserModel';
import CouponModel from '../../models/CouponModel';
import { errors } from '../../middleware/AsyncHandler';

// Mock models
jest.mock('../../models/OrderModel');
jest.mock('../../models/ProductModel');
jest.mock('../../models/UserModel');
jest.mock('../../models/CouponModel');

describe('OrderService', () => {
  let orderService: OrderService;

  beforeEach(() => {
    orderService = new OrderService();
    jest.clearAllMocks();
  });

  describe('createOrder', () => {
    it('should create order successfully with valid data', async () => {
      const mockOrder = {
        _id: 'order-123',
        user: 'user-123',
        items: [
          { product: 'prod-1', quantity: 1, price: 100, name: 'Product 1' },
        ],
        total: 100,
        status: 'pending',
      };

      (OrderModel.prototype.constructor as jest.Mock).mockImplementation(() => ({
        save: jest.fn().mockResolvedValue(mockOrder),
      }));

      (ProductModel.findById as jest.Mock).mockResolvedValue({
        _id: 'prod-1',
        countInStock: 10,
        name: 'Product 1',
      });

      (UserModel.findById as jest.Mock).mockResolvedValue({
        _id: 'user-123',
        phone: '+216XXXXXXXXX',
      });

      const result = await orderService.createOrder('user-123', {
        items: mockOrder.items,
        shippingAddress: {
          street: 'Test Street',
          city: 'Tunis',
          postalCode: '1000',
          country: 'Tunisia',
        },
      });

      expect(result).toEqual(mockOrder);
    });

    it('should prevent duplicate orders with idempotency key', async () => {
      const idempotencyKey = 'test-key-123';
      const existingOrder = { _id: 'order-1', total: 100 };

      (OrderModel.findOne as jest.Mock).mockResolvedValue(existingOrder);

      const result = await orderService.createOrder('user-123', {
        items: [],
        shippingAddress: {
          street: 'Test',
          city: 'Tunis',
          postalCode: '1000',
          country: 'Tunisia',
        },
        idempotencyKey,
      });

      expect(result).toEqual(existingOrder);
      expect(OrderModel.findOne).toHaveBeenCalledWith({
        idempotencyKey,
        user: 'user-123',
      });
    });

    it('should throw error for product not found', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        orderService.createOrder('user-123', {
          items: [{ product: 'invalid-id', quantity: 1, price: 100, name: 'Product' }],
          shippingAddress: {
            street: 'Test',
            city: 'Tunis',
            postalCode: '1000',
            country: 'Tunisia',
          },
        })
      ).rejects.toThrow();
    });

    it('should throw error for insufficient stock', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue({
        _id: 'prod-1',
        countInStock: 0,
        name: 'Product 1',
      });

      await expect(
        orderService.createOrder('user-123', {
          items: [{ product: 'prod-1', quantity: 5, price: 100, name: 'Product 1' }],
          shippingAddress: {
            street: 'Test',
            city: 'Tunis',
            postalCode: '1000',
            country: 'Tunisia',
          },
        })
      ).rejects.toThrow();
    });
  });

  describe('updateOrderStatus', () => {
    it('should update order status successfully', async () => {
      const mockOrder = {
        _id: 'order-1',
        status: 'pending',
        save: jest.fn().mockResolvedValue({
          status: 'confirmed',
          save: jest.fn(),
        }),
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const result = await orderService.updateOrderStatus(
        'order-1',
        'confirmed',
        'Order confirmed'
      );

      expect(result.status).toBe('confirmed');
    });

    it('should throw error for invalid status transition', async () => {
      const mockOrder = {
        _id: 'order-1',
        status: 'delivered',
        save: jest.fn(),
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      await expect(
        orderService.updateOrderStatus('order-1', 'pending')
      ).rejects.toThrow();
    });

    it('should throw error for non-existent order', async () => {
      (OrderModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        orderService.updateOrderStatus('invalid-id', 'confirmed')
      ).rejects.toThrow();
    });
  });

  describe('getUserOrders', () => {
    it('should retrieve user orders with pagination', async () => {
      const mockOrders = [
        { _id: 'order-1', total: 100 },
        { _id: 'order-2', total: 200 },
      ];

      (OrderModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue(mockOrders),
          }),
        }),
      });

      (OrderModel.countDocuments as jest.Mock).mockResolvedValue(2);

      const result = await orderService.getUserOrders('user-123', 1, 10);

      expect(result.orders).toEqual(mockOrders);
      expect(result.total).toBe(2);
      expect(result.pages).toBe(1);
    });

    it('should handle empty results', async () => {
      (OrderModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      });

      (OrderModel.countDocuments as jest.Mock).mockResolvedValue(0);

      const result = await orderService.getUserOrders('user-123', 1, 10);

      expect(result.orders).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  describe('applyCoupon', () => {
    it('should apply valid coupon', async () => {
      const mockCoupon = {
        _id: 'coupon-1',
        code: 'SAVE10',
        discountAmount: 50,
        isActive: true,
        expiresAt: new Date(Date.now() + 86400000), // 1 day from now
        maxUses: 100,
        usedCount: 5,
        maxUsesPerUser: 3,
      };

      (CouponModel.findOne as jest.Mock).mockResolvedValue(mockCoupon);
      (OrderModel.countDocuments as jest.Mock).mockResolvedValue(0);

      const discount = await orderService['applyCoupon']('SAVE10', 'user-123');

      expect(discount).toBe(50);
    });

    it('should throw error for expired coupon', async () => {
      const mockCoupon = {
        _id: 'coupon-1',
        code: 'EXPIRED',
        expiresAt: new Date(Date.now() - 86400000), // 1 day ago
      };

      (CouponModel.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        orderService['applyCoupon']('EXPIRED', 'user-123')
      ).rejects.toThrow();
    });

    it('should throw error when coupon exhausted', async () => {
      const mockCoupon = {
        _id: 'coupon-1',
        code: 'LIMITED',
        maxUses: 5,
        usedCount: 5,
        isActive: true,
        expiresAt: new Date(Date.now() + 86400000),
      };

      (CouponModel.findOne as jest.Mock).mockResolvedValue(mockCoupon);

      await expect(
        orderService['applyCoupon']('LIMITED', 'user-123')
      ).rejects.toThrow();
    });
  });

  describe('getAllOrders', () => {
    it('should retrieve all orders with pagination', async () => {
      const mockOrders = [
        { _id: 'order-1', total: 100, status: 'pending' },
        { _id: 'order-2', total: 200, status: 'shipped' },
      ];

      (OrderModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue(mockOrders),
          }),
        }),
      });

      (OrderModel.countDocuments as jest.Mock).mockResolvedValue(2);

      const result = await orderService.getAllOrders(1, 10);

      expect(result.orders).toEqual(mockOrders);
      expect(result.total).toBe(2);
      expect(result.pages).toBe(1);
    });
  });
});
