/**
 * ProductService Unit Tests
 */

import { ProductService } from '../../services/ProductService';
import ProductModel from '../../models/ProductModel';
import { errors } from '../../middleware/AsyncHandler';

jest.mock('../../models/ProductModel');

describe('ProductService', () => {
  let productService: ProductService;

  beforeEach(() => {
    productService = new ProductService();
    jest.clearAllMocks();
  });

  describe('getProducts', () => {
    it('should retrieve all products with pagination', async () => {
      const mockProducts = [
        { _id: 'prod-1', name: 'Product 1', price: 100, countInStock: 10 },
        { _id: 'prod-2', name: 'Product 2', price: 200, countInStock: 5 },
      ];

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

      const result = await productService.getProducts(1, 20);

      expect(result.products).toEqual(mockProducts);
      expect(result.total).toBe(2);
      expect(result.pages).toBe(1);
    });

    it('should filter products by category', async () => {
      const mockProducts = [
        { _id: 'prod-1', name: 'Product 1', category: 'electronics', price: 100 },
      ];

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

      const result = await productService.getProducts(1, 20, { category: 'electronics' });

      expect(result.products).toEqual(mockProducts);
      expect(ProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'electronics' })
      );
    });

    it('should filter products by price range', async () => {
      const mockProducts = [
        { _id: 'prod-1', name: 'Product 1', price: 150 },
      ];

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

      const result = await productService.getProducts(1, 20, {
        minPrice: 100,
        maxPrice: 200,
      });

      expect(result.products).toEqual(mockProducts);
      expect(ProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          price: { $gte: 100, $lte: 200 },
        })
      );
    });

    it('should filter products in stock', async () => {
      const mockProducts = [
        { _id: 'prod-1', countInStock: 10 },
      ];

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

      const result = await productService.getProducts(1, 20, { inStock: true });

      expect(result.products).toEqual(mockProducts);
      expect(ProductModel.find).toHaveBeenCalledWith(
        expect.objectContaining({ countInStock: { $gt: 0 } })
      );
    });

    it('should handle empty results', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });

      (ProductModel.countDocuments as jest.Mock).mockResolvedValue(0);

      const result = await productService.getProducts(1, 20);

      expect(result.products).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.pages).toBe(0);
    });
  });

  describe('getProductById', () => {
    it('should retrieve product by ID', async () => {
      const mockProduct = {
        _id: 'prod-1',
        name: 'Product 1',
        price: 100,
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const result = await productService.getProductById('prod-1');

      expect(result).toEqual(mockProduct);
      expect(ProductModel.findById).toHaveBeenCalledWith('prod-1');
    });

    it('should throw error for non-existent product', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(productService.getProductById('invalid-id')).rejects.toThrow();
    });
  });

  describe('getProductBySlug', () => {
    it('should retrieve product by slug', async () => {
      const mockProduct = {
        _id: 'prod-1',
        name: 'Product 1',
        slug: 'product-1',
      };

      (ProductModel.findOne as jest.Mock).mockResolvedValue(mockProduct);

      const result = await productService.getProductBySlug('product-1');

      expect(result).toEqual(mockProduct);
      expect(ProductModel.findOne).toHaveBeenCalledWith({ slug: 'product-1' });
    });

    it('should throw error for non-existent slug', async () => {
      (ProductModel.findOne as jest.Mock).mockResolvedValue(null);

      await expect(productService.getProductBySlug('invalid-slug')).rejects.toThrow();
    });
  });

  describe('addProductReview', () => {
    it('should add review to product', async () => {
      const mockProduct = {
        _id: 'prod-1',
        reviews: [],
        save: jest.fn().mockResolvedValue({
          _id: 'prod-1',
          reviews: [{
            user: 'user-1',
            rating: 5,
            comment: 'Great product',
          }],
        }),
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const result = await productService.addProductReview('prod-1', 'user-1', {
        rating: 5,
        comment: 'Great product',
      });

      expect(ProductModel.findById).toHaveBeenCalledWith('prod-1');
      expect(result.reviews.length).toBeGreaterThan(0);
    });

    it('should throw error for invalid rating', async () => {
      (ProductModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        productService.addProductReview('prod-1', 'user-1', {
          rating: 10, // invalid rating
          comment: 'Great product',
        })
      ).rejects.toThrow();
    });
  });

  describe('getPopularProducts', () => {
    it('should retrieve popular products sorted by rating', async () => {
      const mockProducts = [
        { _id: 'prod-1', name: 'Product 1', rating: 4.8 },
        { _id: 'prod-2', name: 'Product 2', rating: 4.5 },
      ];

      (ProductModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue(mockProducts),
        }),
      });

      const result = await productService.getPopularProducts(10);

      expect(result).toEqual(mockProducts);
      expect(result[0].rating).toBeGreaterThanOrEqual(result[1].rating);
    });
  });

  describe('getLowStockProducts', () => {
    it('should retrieve products with low stock', async () => {
      const mockProducts = [
        { _id: 'prod-1', name: 'Product 1', countInStock: 5 },
      ];

      (ProductModel.find as jest.Mock).mockResolvedValue(mockProducts);

      const result = await productService.getLowStockProducts(10);

      expect(result).toEqual(mockProducts);
      expect(ProductModel.find).toHaveBeenCalledWith({
        countInStock: { $lte: 10 },
      });
    });
  });

  describe('updateProductStock', () => {
    it('should update product stock', async () => {
      const mockProduct = {
        _id: 'prod-1',
        countInStock: 10,
        save: jest.fn().mockResolvedValue({
          _id: 'prod-1',
          countInStock: 9,
        }),
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const result = await productService.updateProductStock('prod-1', -1);

      expect(ProductModel.findById).toHaveBeenCalledWith('prod-1');
      expect(result.countInStock).toBeLessThan(10);
    });

    it('should throw error if stock goes negative', async () => {
      const mockProduct = {
        _id: 'prod-1',
        countInStock: 1,
      };

      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      await expect(
        productService.updateProductStock('prod-1', -5)
      ).rejects.toThrow();
    });
  });
});
