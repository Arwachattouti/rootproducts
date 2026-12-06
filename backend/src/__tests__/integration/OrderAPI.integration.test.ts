/**
 * Order API Integration Tests
 */

import request from 'supertest';
import app from '../../server';
import OrderModel from '../../models/OrderModel';
import UserModel from '../../models/UserModel';
import ProductModel from '../../models/ProductModel';

jest.mock('../../models/OrderModel');
jest.mock('../../models/UserModel');
jest.mock('../../models/ProductModel');

describe('Order API Integration Tests', () => {
  const mockUser = {
    _id: 'user-1',
    email: 'test@example.com',
    token: 'test-token',
  };

  const mockProduct = {
    _id: 'prod-1',
    name: 'Test Product',
    price: 100,
    countInStock: 10,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/orders', () => {
    it('should create order with valid data', async () => {
      const orderData = {
        items: [
          {
            product: 'prod-1',
            quantity: 1,
            price: 100,
            name: 'Test Product',
          },
        ],
        shippingAddress: {
          street: 'Test Street',
          city: 'Tunis',
          postalCode: '1000',
          country: 'Tunisia',
        },
      };

      (UserModel.findById as jest.Mock).mockResolvedValue(mockUser);
      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const mockOrderData = {
        _id: 'order-1',
        user: 'user-1',
        items: orderData.items,
        total: 100,
        status: 'pending',
        save: jest.fn().mockResolvedValue({
          _id: 'order-1',
          status: 'pending',
        }),
      };

      (OrderModel.prototype.constructor as jest.Mock).mockImplementation(() => mockOrderData);

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send(orderData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('_id');
      expect(response.body.status).toBe('pending');
    });

    it('should return 400 for missing required fields', async () => {
      const invalidData = {
        items: [],
        // Missing shippingAddress
      };

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send(invalidData);

      expect(response.status).toBe(400);
    });

    it('should return 401 if not authenticated', async () => {
      const orderData = {
        items: [],
        shippingAddress: {},
      };

      const response = await request(app)
        .post('/api/orders')
        .send(orderData);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/orders/:id', () => {
    it('should retrieve order by ID', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        items: [],
        total: 100,
        status: 'pending',
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .get('/api/orders/order-1')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
      expect(response.body._id).toBe('order-1');
    });

    it('should return 404 if order not found', async () => {
      (OrderModel.findById as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/orders/invalid-id')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/orders/:id/status', () => {
    it('should update order status by admin', async () => {
      const mockOrder = {
        _id: 'order-1',
        status: 'pending',
        save: jest.fn().mockResolvedValue({
          status: 'confirmed',
        }),
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .patch('/api/orders/order-1/status')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .set('X-Admin', 'true')
        .send({ status: 'confirmed' });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('confirmed');
    });

    it('should return 403 if not admin', async () => {
      const response = await request(app)
        .patch('/api/orders/order-1/status')
        .set('Authorization', `Bearer ${mockUser.token}`)
        .send({ status: 'confirmed' });

      expect(response.status).toBe(403);
    });
  });

  describe('GET /api/orders/user/:userId', () => {
    it('should retrieve user orders', async () => {
      const mockOrders = [
        { _id: 'order-1', total: 100 },
        { _id: 'order-2', total: 200 },
      ];

      (OrderModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue(mockOrders),
              }),
            }),
          }),
        }),
      });

      (OrderModel.countDocuments as jest.Mock).mockResolvedValue(2);

      const response = await request(app)
        .get('/api/orders/user/user-1')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
      expect(response.body.orders).toHaveLength(2);
    });
  });

  describe('POST /api/orders/:id/cancel', () => {
    it('should cancel order if status is pending', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'pending',
        save: jest.fn().mockResolvedValue({
          status: 'cancelled',
        }),
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .post('/api/orders/order-1/cancel')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('cancelled');
    });

    it('should not cancel order if not pending', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'shipped',
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      const response = await request(app)
        .post('/api/orders/order-1/cancel')
        .set('Authorization', `Bearer ${mockUser.token}`);

      expect(response.status).toBe(400);
    });
  });
});
