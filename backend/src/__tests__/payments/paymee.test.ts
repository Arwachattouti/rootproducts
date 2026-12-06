import axios from 'axios';
import OrderModel from '../../models/OrderModel';
import { createPaymeePayment, receivePaymeeWebhook } from '../../controllers/paymentController';

jest.mock('axios');
jest.mock('../../models/OrderModel', () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findById: jest.fn(),
  },
}));

const API_TOKEN = 'unit-test-paymee-key';
const ORDER_ID = '64b000000000000000000001';
const USER_ID = '64b000000000000000000002';
const makeResponse = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() } as any);
const makeRequest = (body: unknown, userId = USER_ID) => ({
  body,
  params: {},
  user: { _id: userId, firstName: 'Test', lastName: 'Client', email: 'client@example.tn', phone: '+21620000000' },
} as any);
const paidOrder = (overrides = {}) => ({
  _id: ORDER_ID,
  user: USER_ID,
  total: 42.5,
  status: 'pending',
  isPaid: false,
  paymentMethod: 'paymee',
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});
const makeChecksum = (token: string, paid: boolean) =>
  require('crypto').createHash('md5').update(`${token}${paid ? '1' : '0'}${API_TOKEN}`).digest('hex');

beforeEach(() => {
  jest.clearAllMocks();
  process.env.PAYMEE_API_TOKEN = API_TOKEN;
  process.env.PAYMEE_MODE = 'sandbox';
  process.env.PAYMEE_BASE_URL = 'https://sandbox.paymee.tn/api/v2';
  process.env.PAYMEE_VENDOR_ID = '4193';
  process.env.FRONTEND_URL = 'https://shop.example.tn';
  process.env.API_PUBLIC_URL = 'https://api.example.tn';
});

afterAll(() => {
  delete process.env.PAYMEE_API_TOKEN;
  delete process.env.PAYMEE_MODE;
  delete process.env.PAYMEE_BASE_URL;
  delete process.env.PAYMEE_VENDOR_ID;
  delete process.env.FRONTEND_URL;
  delete process.env.API_PUBLIC_URL;
});

describe('Paiement Paymee', () => {
  it('crée un paiement depuis le total en base et renvoie uniquement le lien utile', async () => {
    const order = paidOrder() as ReturnType<typeof paidOrder> & { paymeeToken?: string; paymentMethod: string };
    (OrderModel.findOne as jest.Mock).mockResolvedValue(order);
    (axios.post as jest.Mock).mockResolvedValue({ data: {
      status: true,
      data: { token: 'provider-token', order_id: ORDER_ID, payment_url: 'https://sandbox.paymee.tn/gateway/provider-token' },
    } });
    const res = makeResponse();

    await createPaymeePayment(makeRequest({ orderId: ORDER_ID, amount: 0.01 }), res);

    expect(axios.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ amount: 42.5 }), expect.any(Object));
    expect(order.paymentMethod).toBe('paymee');
    expect(order.paymeeToken).toBe('provider-token');
    expect(res.json).toHaveBeenCalledWith({ success: true, paymentUrl: 'https://sandbox.paymee.tn/gateway/provider-token', status: 'pending' });
  });

  it('ne crée pas de lien si le prestataire refuse la demande', async () => {
    (OrderModel.findOne as jest.Mock).mockResolvedValue(paidOrder());
    (axios.post as jest.Mock).mockRejectedValue(new Error('provider unavailable'));
    const res = makeResponse();

    await createPaymeePayment(makeRequest({ orderId: ORDER_ID }), res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('traite un callback dupliqué de façon idempotente', async () => {
    (OrderModel.findOne as jest.Mock).mockResolvedValue(paidOrder({ isPaid: true, paymeeToken: 'provider-token' }));
    const res = makeResponse();

    await receivePaymeeWebhook(makeRequest({
      token: 'provider-token', order_id: ORDER_ID, payment_status: true, amount: 42.5,
      check_sum: makeChecksum('provider-token', true),
    }), res);

    expect(OrderModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ success: true, status: 'paid' });
  });

  it('refuse un montant qui ne correspond pas à la commande', async () => {
    (OrderModel.findOne as jest.Mock).mockResolvedValue(paidOrder({ paymeeToken: 'provider-token' }));
    const res = makeResponse();

    await receivePaymeeWebhook(makeRequest({
      token: 'provider-token', order_id: ORDER_ID, payment_status: true, amount: 0.01,
      check_sum: makeChecksum('provider-token', true),
    }), res);

    expect(OrderModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('ne crée pas de paiement pour une commande appartenant à un autre utilisateur', async () => {
    (OrderModel.findOne as jest.Mock).mockResolvedValue(null);
    const res = makeResponse();

    await createPaymeePayment(makeRequest({ orderId: ORDER_ID }, '64b000000000000000000003'), res);

    expect(OrderModel.findOne).toHaveBeenCalledWith({ _id: ORDER_ID, user: '64b000000000000000000003' });
    expect(axios.post).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
