/**
 * Product API Integration Tests
 */

import request from 'supertest';
import app from '../../server';
import ProductModel from '../../models/ProductModel';

jest.mock('../../models/ProductModel');

describe('Product API Integration Tests', () => {
  const mockProduct = {
    _id: 'prod-1',
    name: 'Test Product',
    description: 'Test description',
    price: 99.99,
    category: 'electronics',
    countInStock: 10,
    rating: 4.5,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/products', () => {
    it('should retrieve products with pagination', async () => {
      const mockProducts = [mockProduct];

      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue(mockProducts),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/products')
        .query({ page: 1, limit: 20 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('products');
      expect(response.body.products).toHaveLength(1);
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('pages');
    });

    it('should filter products by category', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([mockProduct]),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/products')
        .query({ category: 'electronics' });

      expect(response.status).toBe(200);
      expect(ProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'electronics' })
      );
    });

    it('should filter products by price range', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([mockProduct]),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/products')
        .query({ minPrice: 50, maxPrice: 150 });

      expect(response.status).toBe(200);
    });

    it('should search products by name', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([mockProduct]),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/products')
        .query({ search: 'test' });

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/products/:id', () => {
    it('should retrieve product by ID', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const response = await request(app)
        .get('/api/products/prod-1');

      expect(response.status).toBe(200);
      expect(response.body._id).toBe('prod-1');
      expect(response.body.name).toBe('Test Product');
    });

    it('should return 404 if product not found', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/products/invalid-id');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/products/slug/:slug', () => {
    it('should retrieve product by slug', async () => {
      (ProductModel.findOne as jest.Mock).mockResolvedValue(mockProduct);

      const response = await request(app)
        .get('/api/products/slug/test-product');

      expect(response.status).toBe(200);
      expect(response.body._id).toBe('prod-1');
    });
  });

  describe('POST /api/products/:id/reviews', () => {
    it('should add review to product', async () => {
      const mockProductWithReview = {
        ...mockProduct,
        reviews: [
          {
            user: 'user-1',
            rating: 5,
            comment: 'Great product',
          },
        ],
        save: jest.fn().mockResolvedValue({
          ...mockProduct,
          reviews: [
            {
              user: 'user-1',
              rating: 5,
              comment: 'Great product',
            },
          ],
        }),
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProductWithReview);

      const response = await request(app)
        .post('/api/products/prod-1/reviews')
        .send({
          rating: 5,
          comment: 'Great product',
        });

      expect(response.status).toBe(201);
      expect(response.body.reviews).toBeDefined();
    });

    it('should validate rating between 1-5', async () => {
      const response = await request(app)
        .post('/api/products/prod-1/reviews')
        .send({
          rating: 10,
          comment: 'Invalid rating',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/products/popular', () => {
    it('should retrieve popular products', async () => {
      const popularProducts = [
        { ...mockProduct, rating: 4.8 },
        { ...mockProduct, _id: 'prod-2', rating: 4.5 },
      ];

      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue(popularProducts),
        }),
      });

      const response = await request(app)
        .get('/api/products/popular')
        .query({ limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body[0].rating).toBeGreaterThanOrEqual(response.body[1].rating);
    });
  });

  describe('GET /api/products/low-stock', () => {
    it('should retrieve low stock products', async () => {
      const lowStockProducts = [
        { ...mockProduct, countInStock: 2 },
      ];

      (ProductModel.find as jest.Mock).mockResolvedValue(lowStockProducts);

      const response = await request(app)
        .get('/api/products/low-stock')
        .query({ threshold: 10 });

      expect(response.status).toBe(200);
      expect(response.body).toBeDefined();
    });
  });

  describe('POST /api/products (Admin only)', () => {
    it('should create product with admin token', async () => {
      const productData = {
        name: 'New Product',
        description: 'New description',
        price: 199.99,
        category: 'electronics',
        countInStock: 20,
      };

      const newProduct = {
        _id: 'prod-new',
        ...productData,
        save: jest.fn().mockResolvedValue({
          _id: 'prod-new',
          ...productData,
        }),
      };

      (ProductModel.prototype.constructor as jest.Mock).mockImplementation(() => newProduct);

      const response = await request(app)
        .post('/api/products')
        .set('X-Admin', 'true')
        .send(productData);

      expect(response.status).toBe(201);
      expect(response.body._id).toBe('prod-new');
    });

    it('should return 403 if not admin', async () => {
      const productData = {
        name: 'New Product',
        price: 199.99,
      };

      const response = await request(app)
        .post('/api/products')
        .send(productData);

      expect(response.status).toBe(403);
    });
  });

  describe('PATCH /api/products/:id (Admin only)', () => {
    it('should update product by admin', async () => {
      const updatedProduct = {
        ...mockProduct,
        price: 149.99,
        save: jest.fn().mockResolvedValue({
          ...mockProduct,
          price: 149.99,
        }),
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(updatedProduct);

      const response = await request(app)
        .patch('/api/products/prod-1')
        .set('X-Admin', 'true')
        .send({ price: 149.99 });

      expect(response.status).toBe(200);
      expect(response.body.price).toBe(149.99);
    });
  });

  describe('DELETE /api/products/:id (Admin only)', () => {
    it('should delete product by admin', async () => {
      (ProductModel.findByIdAndDelete as jest.Mock).mockResolvedValue(mockProduct);

      const response = await request(app)
        .delete('/api/products/prod-1')
        .set('X-Admin', 'true');

      expect(response.status).toBe(200);
    });

    it('should return 403 if not admin', async () => {
      const response = await request(app)
        .delete('/api/products/prod-1');

      expect(response.status).toBe(403);
    });
  });
});
