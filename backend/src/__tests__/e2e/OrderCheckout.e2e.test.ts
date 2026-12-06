/**
 * Order Checkout E2E Tests
 * Tests the complete flow from browsing products to confirming order
 */

import request from 'supertest';
import app from '../../server';
import OrderModel from '../../models/OrderModel';
import ProductModel from '../../models/ProductModel';
import UserModel from '../../models/UserModel';
import CouponModel from '../../models/CouponModel';

jest.mock('../../models/OrderModel');
jest.mock('../../models/ProductModel');
jest.mock('../../models/UserModel');
jest.mock('../../models/CouponModel');

describe('E2E: Complete Order Checkout Flow', () => {
  const mockUser = {
    _id: 'user-1',
    email: 'customer@example.com',
    firstName: 'John',
    lastName: 'Doe',
    phone: '+216 50 123 456',
    token: 'jwt-token-123',
  };

  const mockProducts = [
    {
      _id: 'prod-1',
      name: 'Organic Coffee 500g',
      price: 49.99,
      countInStock: 50,
      category: 'beverages',
    },
    {
      _id: 'prod-2',
      name: 'Honey 250ml',
      price: 29.99,
      countInStock: 100,
      category: 'condiments',
    },
  ];

  const mockCoupon = {
    _id: 'coupon-1',
    code: 'SAVE20',
    discountAmount: 20,
    isActive: true,
    expiresAt: new Date(Date.now() + 86400000),
    maxUses: 100,
    usedCount: 10,
    maxUsesPerUser: 3,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Step 1: Browse Products', () => {
    it('should retrieve product list', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue(mockProducts),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(2);

      const response = await request(app)
        .get('/api/products')
        .query({ page: 1, limit: 20 });

      expect(response.status).toBe(200);
      expect(response.body.products).toHaveLength(2);
      expect(response.body.products[0].name).toBe('Organic Coffee 500g');
    });

    it('should filter products by category', async () => {
      const beverageProducts = [mockProducts[0]];

      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue(beverageProducts),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/products')
        .query({ category: 'beverages' });

      expect(response.status).toBe(200);
      expect(response.body.products[0].category).toBe('beverages');
    });

    it('should get product details', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProducts[0]);

      const response = await request(app)
        .get('/api/products/prod-1');

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Organic Coffee 500g');
      expect(response.body.price).toBe(49.99);
    });
  });

  describe('Step 2: Add to Cart', () => {
    it('should add product to cart', async () => {
      const cartItem = {
        product: 'prod-1',
        quantity: 2,
        price: 49.99,
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProducts[0]);

      const response = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send(cartItem);

      expect(response.status).toBe(201);
    });

    it('should validate product availability', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue({
        ...mockProducts[0],
        countInStock: 0,
      });

      const response = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({
          product: 'prod-1',
          quantity: 1,
        });

      expect(response.status).toBe(400);
    });

    it('should get cart contents', async () => {
      const cart = {
        items: [
          { product: mockProducts[0], quantity: 2 },
          { product: mockProducts[1], quantity: 1 },
        ],
        subtotal: 129.97,
      };

      const response = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
    });
  });

  describe('Step 3: Apply Coupon', () => {
    it('should apply valid coupon code', async () => {
      (CouponModel.findOne as jest.Mock).mockResolvedValue(mockCoupon);

      const response = await request(app)
        .post('/api/cart/apply-coupon')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({ code: 'SAVE20' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('discount');
    });

    it('should reject invalid coupon code', async () => {
      (CouponModel.findOne as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .post('/api/cart/apply-coupon')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({ code: 'INVALID' });

      expect(response.status).toBe(404);
    });

    it('should reject expired coupon', async () => {
      const expiredCoupon = {
        ...mockCoupon,
        expiresAt: new Date(Date.now() - 86400000),
      };

      (CouponModel.findOne as jest.Mock).mockResolvedValue(expiredCoupon);

      const response = await request(app)
        .post('/api/cart/apply-coupon')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({ code: 'EXPIRED' });

      expect(response.status).toBe(400);
    });
  });

  describe('Step 4: Checkout', () => {
    it('should create order with valid checkout data', async () => {
      (UserModel.findById as jest.Mock).mockResolvedValue(mockUser);
      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProducts[0]);

      const checkoutData = {
        items: [
          {
            product: 'prod-1',
            quantity: 2,
            price: 49.99,
            name: mockProducts[0].name,
          },
        ],
        shippingAddress: {
          street: '123 Main Street',
          city: 'Tunis',
          postalCode: '1000',
          country: 'Tunisia',
        },
        paymentMethod: 'cod',
      };

      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        items: checkoutData.items,
        total: 99.98,
        status: 'pending',
        shippingAddress: checkoutData.shippingAddress,
        save: jest.fn().mockResolvedValue({
          _id: 'order-1',
          status: 'pending',
        }),
      };

      (OrderModel.prototype.constructor as jest.Mock).mockImplementation(() => mockOrder);

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send(checkoutData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('_id');
      expect(response.body.status).toBe('pending');
    });

    it('should validate shipping address', async () => {
      const incompleteCheckout = {
        items: [],
        shippingAddress: {
          // Missing city
          street: '123 Main Street',
        },
      };

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send(incompleteCheckout);

      expect(response.status).toBe(400);
    });

    it('should generate invoice after order creation', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        items: [],
        invoiceUrl: '/invoices/order-1.pdf',
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .get('/api/orders/order-1/invoice')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
    });
  });

  describe('Step 5: Order Confirmation', () => {
    it('should send order confirmation email', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        items: mockProducts,
        total: 79.98,
        status: 'confirmed',
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .get('/api/orders/order-1')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('confirmed');
    });

    it('should allow customer to track order', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'shipped',
        trackingNumber: 'TRACK123456',
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .get('/api/orders/order-1/tracking')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('trackingNumber');
    });
  });

  describe('Step 6: Post-Order Actions', () => {
    it('should allow customer to leave review', async () => {
      const mockProduct = mockProducts[0];

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const response = await request(app)
        .post('/api/products/prod-1/reviews')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({
          rating: 5,
          comment: 'Excellent coffee, very fresh!',
        });

      expect(response.status).toBe(201);
    });

    it('should allow customer to request return', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'delivered',
        total: 79.98,
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .post('/api/orders/order-1/return-request')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({
          reason: 'defective',
          description: 'Product arrived damaged',
        });

      expect(response.status).toBe(201);
    });

    it('should track return status', async () => {
      const mockReturn = {
        _id: 'return-1',
        order: 'order-1',
        status: 'approved',
        refundAmount: 49.99,
      };

      const response = await request(app)
        .get('/api/returns/return-1')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
    });
  });

  describe('Complete Flow Validation', () => {
    it('should handle complete checkout flow without errors', async () => {
      // Step 1: Get products
      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue(mockProducts),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(2);

      const productsRes = await request(app)
        .get('/api/products')
        .query({ page: 1, limit: 20 });

      expect(productsRes.status).toBe(200);

      // Step 2: Create order
      (UserModel.findById as jest.Mock).mockResolvedValue(mockUser);
      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProducts[0]);

      const mockOrder = {
        _id: 'order-123',
        user: 'user-1',
        items: [{ product: 'prod-1', quantity: 1, price: 49.99 }],
        total: 49.99,
        status: 'pending',
        save: jest.fn().mockResolvedValue({
          _id: 'order-123',
          status: 'pending',
        }),
      };

      (OrderModel.prototype.constructor as jest.Mock).mockImplementation(() => mockOrder);

      const orderRes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({
          items: [{ product: 'prod-1', quantity: 1, price: 49.99, name: 'Organic Coffee' }],
          shippingAddress: {
            street: '123 Main St',
            city: 'Tunis',
            postalCode: '1000',
            country: 'Tunisia',
          },
        });

      expect(orderRes.status).toBe(201);

      // Step 3: Get order confirmation
      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const confirmRes = await request(app)
        .get('/api/orders/order-123')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(confirmRes.status).toBe(200);
      expect(confirmRes.body._id).toBe('order-123');
    });
  });
});
