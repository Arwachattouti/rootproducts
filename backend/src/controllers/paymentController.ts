import crypto from 'crypto';
import axios from 'axios';
import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import OrderModel from '../models/OrderModel';
import { getPaymeeConfig } from '../config/payment';

interface PaymeeCreateResponse {
  status?: boolean;
  data?: {
    token?: string;
    order_id?: string | number;
    payment_url?: string;
  };
}

interface PaymeeWebhook {
  token?: string;
  check_sum?: string;
  payment_status?: boolean;
  order_id?: string | number;
  amount?: number | string;
  transaction_id?: string | number;
}

const toCents = (value: number): number => Math.round(value * 100);

const secureEqualHex = (left: string, right: string): boolean => {
  if (!/^[a-f0-9]{32}$/i.test(left) || !/^[a-f0-9]{32}$/i.test(right)) return false;
  return crypto.timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
};

/** Crée un lien Paymee depuis une commande déjà persistée et ses données serveur. */
export const createPaymeePayment = async (req: AuthenticatedRequest, res: Response) => {
  const config = getPaymeeConfig();
  if (!config) {
    return res.status(503).json({ success: false, message: 'Le paiement en ligne est momentanément indisponible.' });
  }

  const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
  if (!Types.ObjectId.isValid(orderId) || !req.user?._id) {
    return res.status(400).json({ success: false, message: 'Commande invalide.' });
  }

  const order = await OrderModel.findOne({ _id: orderId, user: req.user._id } as any);
  if (!order) return res.status(404).json({ success: false, message: 'Commande introuvable.' });
  if (order.isPaid) return res.status(409).json({ success: false, message: 'Cette commande est déjà réglée.' });
  if (order.status !== 'pending' || !Number.isFinite(order.total) || order.total <= 0) {
    return res.status(409).json({ success: false, message: 'Cette commande ne peut pas être payée.' });
  }

  if (order.paymeeToken && order.paymeePaymentUrl) {
    return res.status(200).json({ success: true, paymentUrl: order.paymeePaymentUrl, status: 'pending' });
  }

  const customer = req.user;
  const payload = {
    amount: Number(order.total.toFixed(2)),
    note: `Commande #${order._id}`,
    first_name: customer.firstName,
    last_name: customer.lastName,
    email: customer.email,
    phone: customer.phone || '',
    return_url: `${config.frontendUrl}/order-success?orderId=${order._id}`,
    cancel_url: `${config.frontendUrl}/paiement?orderId=${order._id}&payment=cancelled`,
    webhook_url: `${config.publicApiUrl}/api/payments/paymee/webhook`,
    order_id: order._id.toString(),
  };

  try {
    const response = await axios.post<PaymeeCreateResponse>(`${config.baseUrl}/payments/create`, payload, {
      headers: { Authorization: `Token ${config.token}`, 'Content-Type': 'application/json' },
      timeout: 10000,
    });
    const providerData = response.data?.data;
    const paymentUrl = providerData?.payment_url;
    const providerToken = providerData?.token;
    const paymentHost = paymentUrl ? new URL(paymentUrl).hostname : '';
    const allowedHost = config.mode === 'sandbox' ? 'sandbox.paymee.tn' : 'app.paymee.tn';

    if (
      response.data?.status !== true ||
      !providerToken ||
      providerData?.order_id?.toString() !== order._id.toString() ||
      !paymentUrl ||
      !paymentUrl.startsWith('https://') ||
      paymentHost !== allowedHost
    ) {
      return res.status(502).json({ success: false, message: 'Le prestataire n’a pas créé un paiement valide.' });
    }

    order.paymentMethod = 'paymee';
    order.paymeeToken = providerToken;
    order.paymeePaymentUrl = paymentUrl;
    await order.save();

    return res.status(200).json({ success: true, paymentUrl, status: 'pending' });
  } catch {
    return res.status(502).json({ success: false, message: 'Impossible de créer le paiement pour le moment.' });
  }
};

/** Réception idempotente du webhook Paymee, authentifié par son checksum documenté. */
export const receivePaymeeWebhook = async (req: AuthenticatedRequest, res: Response) => {
  const config = getPaymeeConfig();
  const event = req.body as PaymeeWebhook;
  if (!config || !event?.token || typeof event.payment_status !== 'boolean' || !event.check_sum) {
    return res.status(400).json({ success: false });
  }

  const expectedChecksum = crypto
    .createHash('md5')
    .update(`${event.token}${event.payment_status ? '1' : '0'}${config.token}`)
    .digest('hex');
  if (!secureEqualHex(event.check_sum, expectedChecksum)) {
    return res.status(401).json({ success: false });
  }

  const order = await OrderModel.findOne({ _id: event.order_id, paymeeToken: event.token } as any);
  if (!order || order.paymentMethod !== 'paymee') return res.status(404).json({ success: false });
  if (toCents(Number(event.amount)) !== toCents(order.total)) {
    return res.status(409).json({ success: false, message: 'Montant de paiement incohérent.' });
  }
  if (!event.payment_status) return res.status(200).json({ success: true, status: 'failed' });
  if (order.isPaid) return res.status(200).json({ success: true, status: 'paid' });
  if (order.status !== 'pending') return res.status(409).json({ success: false });

  const updated = await OrderModel.findOneAndUpdate(
    { _id: order._id, paymeeToken: event.token, isPaid: false, status: 'pending' } as any,
    {
      $set: {
        isPaid: true,
        paidAt: new Date(),
        paymentStatus: 'collected',
        status: 'confirmed',
        paymentResult: { id: event.transaction_id?.toString(), status: 'SUCCESS' },
      },
    },
    { new: true }
  );

  if (!updated) {
    const latest = await OrderModel.findById(order._id);
    if (latest?.isPaid && latest.paymeeToken === event.token) {
      return res.status(200).json({ success: true, status: 'paid' });
    }
    return res.status(409).json({ success: false });
  }
  return res.status(200).json({ success: true, status: 'paid' });
};

/** La redirection navigateur ne confirme jamais à elle seule un paiement. */
export const verifyPaymeePayment = async (req: AuthenticatedRequest, res: Response) => {
  const token = typeof req.params.token === 'string' ? req.params.token : '';
  const order = await OrderModel.findOne({ paymeeToken: token, user: req.user?._id } as any);
  if (!order) return res.status(404).json({ success: false, status: 'unknown' });
  return res.status(200).json({ success: true, status: order.isPaid ? 'paid' : 'pending', orderId: order._id });
};
