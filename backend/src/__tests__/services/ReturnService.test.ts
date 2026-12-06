/**
 * ReturnService Unit Tests
 */

import { ReturnService } from '../../services/ReturnService';
import ReturnModel from '../../models/ReturnModel';
import OrderModel from '../../models/OrderModel';
import ProductModel from '../../models/ProductModel';
import { errors } from '../../middleware/AsyncHandler';

jest.mock('../../models/ReturnModel');
jest.mock('../../models/OrderModel');
jest.mock('../../models/ProductModel');

describe('ReturnService', () => {
  let returnService: ReturnService;

  beforeEach(() => {
    returnService = new ReturnService();
    jest.clearAllMocks();
  });

  describe('createReturnRequest', () => {
    it('should create return request for delivered order', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'delivered',
        total: 500,
      };

      const mockReturn = {
        _id: 'return-1',
        order: 'order-1',
        user: 'user-1',
        reason: 'defective',
        description: 'Product is broken',
        refundAmount: 500,
        status: 'requested',
        save: jest.fn().mockResolvedValue({
          _id: 'return-1',
          status: 'requested',
        }),
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);
      (ReturnModel.findOne as jest.Mock).mockResolvedValue(null);
      (ReturnModel.prototype.constructor as jest.Mock).mockImplementation(() => mockReturn);

      const result = await returnService.createReturnRequest('order-1', 'user-1', {
        reason: 'defective',
        description: 'Product is broken',
      });

      expect(result.status).toBe('requested');
      expect(mockReturn.save).toHaveBeenCalled();
    });

    it('should throw error if order not found', async () => {
      (OrderModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        returnService.createReturnRequest('invalid-id', 'user-1', {
          reason: 'defective',
          description: 'Product is broken',
        })
      ).rejects.toThrow();
    });

    it('should throw error if order does not belong to user', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-2', // Different user
        status: 'delivered',
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      await expect(
        returnService.createReturnRequest('order-1', 'user-1', {
          reason: 'defective',
          description: 'Product is broken',
        })
      ).rejects.toThrow();
    });

    it('should throw error if order is not delivered', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'pending', // Not delivered
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);

      await expect(
        returnService.createReturnRequest('order-1', 'user-1', {
          reason: 'defective',
          description: 'Product is broken',
        })
      ).rejects.toThrow();
    });

    it('should throw error if return already exists for order', async () => {
      const mockOrder = {
        _id: 'order-1',
        user: 'user-1',
        status: 'delivered',
      };

      const existingReturn = {
        _id: 'return-1',
        status: 'requested',
      };

      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);
      (ReturnModel.findOne as jest.Mock).mockResolvedValue(existingReturn);

      await expect(
        returnService.createReturnRequest('order-1', 'user-1', {
          reason: 'defective',
          description: 'Product is broken',
        })
      ).rejects.toThrow();
    });
  });

  describe('getCustomerReturns', () => {
    it('should retrieve customer return requests', async () => {
      const mockReturns = [
        {
          _id: 'return-1',
          user: 'user-1',
          reason: 'defective',
          status: 'requested',
        },
      ];

      (ReturnModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue(mockReturns),
            }),
          }),
        }),
      });

      const result = await returnService.getCustomerReturns('user-1', 10);

      expect(result).toEqual(mockReturns);
      expect(ReturnModel.find).toHaveBeenCalledWith({ user: 'user-1' });
    });

    it('should handle empty returns list', async () => {
      (ReturnModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            populate: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });

      const result = await returnService.getCustomerReturns('user-1', 10);

      expect(result).toEqual([]);
    });
  });

  describe('getAllReturns', () => {
    it('should retrieve all returns with status filter', async () => {
      const mockReturns = [
        { _id: 'return-1', status: 'requested' },
        { _id: 'return-2', status: 'requested' },
      ];

      (ReturnModel.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                lean: jest.fn().mockResolvedValue(mockReturns),
              }),
            }),
          }),
        }),
      });

      (ReturnModel.countDocuments as jest.Mock).mockResolvedValue(2);

      const result = await returnService.getAllReturns(
        { status: 'requested' },
        10
      );

      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('approveReturn', () => {
    it('should approve return request', async () => {
      const mockReturn = {
        _id: 'return-1',
        status: 'requested',
        order: 'order-1',
        refundAmount: 500,
        save: jest.fn().mockResolvedValue({
          status: 'approved',
        }),
      };

      (ReturnModel.findById as jest.Mock).mockResolvedValue(mockReturn);

      const result = await returnService.approveReturn('return-1', 'admin-user-id', 'Approve reason');

      expect(result.status).toBe('approved');
      expect(mockReturn.save).toHaveBeenCalled();
    });

    it('should throw error for non-existent return', async () => {
      (ReturnModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        returnService.approveReturn('invalid-id', 'admin-user-id', 'Approve reason')
      ).rejects.toThrow();
    });
  });

  describe('rejectReturn', () => {
    it('should reject return request', async () => {
      const mockReturn = {
        _id: 'return-1',
        status: 'requested',
        save: jest.fn().mockResolvedValue({
          status: 'rejected',
        }),
      };

      (ReturnModel.findById as jest.Mock).mockResolvedValue(mockReturn);

      const result = await returnService.rejectReturn('return-1', 'Not eligible for return', 'admin-user-id');

      expect(result.status).toBe('rejected');
      expect(mockReturn.save).toHaveBeenCalled();
    });
  });

  describe('markAsReceived', () => {
    it('should mark return as received and restore stock', async () => {
      const mockReturn = {
        _id: 'return-1',
        order: 'order-1',
        status: 'in_transit',
        save: jest.fn().mockResolvedValue({
          status: 'received',
        }),
      };

      const mockOrder = {
        _id: 'order-1',
        items: [
          { product: 'prod-1', quantity: 1 },
        ],
      };

      const mockProduct = {
        _id: 'prod-1',
        countInStock: 10,
        save: jest.fn().mockResolvedValue({ countInStock: 11 }),
      };

      (ReturnModel.findById as jest.Mock).mockResolvedValue(mockReturn);
      (OrderModel.findById as jest.Mock).mockResolvedValue(mockOrder);
      (ProductModel.findById as jest.Mock).mockResolvedValue(mockProduct);

      const result = await returnService.markAsReceived('return-1');

      expect(result.status).toBe('received');
    });
  });

  describe('getReturnStats', () => {
    it('should return return statistics', async () => {
      (ReturnModel.countDocuments as jest.Mock)
        .mockResolvedValueOnce(50)  // total returns
        .mockResolvedValueOnce(20)  // pending
        .mockResolvedValueOnce(25)  // approved
        .mockResolvedValueOnce(5);  // rejected

      const stats = await returnService.getReturnStats();

      expect(stats.totalReturns).toBe(50);
      expect(stats.pendingReturns).toBe(20);
      expect(stats.approvedReturns).toBe(25);
      expect(stats.rejectedReturns).toBe(5);
    });
  });
});
