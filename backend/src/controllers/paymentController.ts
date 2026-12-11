import crypto from 'crypto';
import axios from 'axios';
import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { getPaymeeConfig } from '../config/payment';

/**
 * Paiement Paymee.
 *
 * Cette version lit et écrit dans Supabase (PostgREST), la seule base
 * réellement branchée en production. La précédente passait par Mongoose, qui
 * n'est jamais connecté : chaque tentative de paiement échouait en 500/404,
 * alors même que la configuration Paymee était correcte.
 *
 * Les identifiants de commande sont des `text` (uuid) côté Supabase, jamais
 * des ObjectId MongoDB.
 */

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

/** Commande telle que renvoyée par `selectRows('orders')`. */
interface OrderRow {
  id: string;
  _id?: string;
  userId?: string;
  user_id?: string;
  total?: number | string;
  status?: string;
  paymentMethod?: string;
  paymeeToken?: string | null;
  paymeePaymentUrl?: string | null;
  isPaid?: boolean;
  paidAt?: string | null;
  [key: string]: any;
}

const toCents = (value: number): number => Math.round(value * 100);

const secureEqualHex = (left: string, right: string): boolean => {
  if (!/^[a-f0-9]{32}$/i.test(left) || !/^[a-f0-9]{32}$/i.test(right)) return false;
  return crypto.timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
};

const orderIdOf = (order: OrderRow): string => String(order.id || order._id || '');

/** Crée un lien Paymee depuis une commande déjà persistée et ses données serveur. */
export const createPaymeePayment = async (req: AuthenticatedRequest, res: Response) => {
  const config = getPaymeeConfig();
  if (!config) {
    return res.status(503).json({ success: false, message: 'Le paiement en ligne est momentanément indisponible.' });
  }

  const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
  const userId = req.user?._id ? String(req.user._id) : '';
  if (!orderId || !userId) {
    return res.status(400).json({ success: false, message: 'Commande invalide.' });
  }

  const order = await selectOne<OrderRow>('orders', { id: orderId });
  // Une commande d'un autre client ne doit jamais être payable : on répond
  // 404, pas 403, pour ne pas révéler son existence.
  if (!order || String(order.userId ?? order.user_id ?? '') !== userId) {
    return res.status(404).json({ success: false, message: 'Commande introuvable.' });
  }

  const total = Number(order.total);
  if (order.isPaid) return res.status(409).json({ success: false, message: 'Cette commande est déjà réglée.' });
  if (order.status !== 'pending' || !Number.isFinite(total) || total <= 0) {
    return res.status(409).json({ success: false, message: 'Cette commande ne peut pas être payée.' });
  }

  if (order.paymeeToken && order.paymeePaymentUrl) {
    return res.status(200).json({ success: true, paymentUrl: order.paymeePaymentUrl, status: 'pending' });
  }

  const customer: Record<string, any> = req.user || {};
  const payload = {
    amount: Number(total.toFixed(2)),
    note: `Commande #${orderId}`,
    first_name: customer.firstName || '',
    last_name: customer.lastName || '',
    email: customer.email || '',
    phone: customer.phone || customer.customerPhone || '',
    return_url: `${config.frontendUrl}/order-success?orderId=${encodeURIComponent(orderId)}`,
    cancel_url: `${config.frontendUrl}/paiement?orderId=${encodeURIComponent(orderId)}&payment=cancelled`,
    webhook_url: `${config.publicApiUrl}/api/payments/paymee/webhook`,
    order_id: orderId,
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
      String(providerData?.order_id ?? '') !== orderId ||
      !paymentUrl ||
      !paymentUrl.startsWith('https://') ||
      paymentHost !== allowedHost
    ) {
      return res.status(502).json({ success: false, message: 'Le prestataire n’a pas créé un paiement valide.' });
    }

    await updateRows('orders', { id: orderId }, {
      paymentMethod: 'paymee',
      paymeeToken: providerToken,
      paymeePaymentUrl: paymentUrl,
    });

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

  const orderId = String(event.order_id ?? '');
  if (!orderId) return res.status(400).json({ success: false });

  // Le token du webhook doit correspondre à celui stocké sur la commande :
  // c'est ce qui empêche de rejouer un paiement valide sur une autre commande.
  const matches = await selectRows<OrderRow>('orders', { filters: { paymeeToken: event.token }, limit: 1 });
  const order = matches.find((row) => orderIdOf(row) === orderId);
  if (!order || order.paymentMethod !== 'paymee') return res.status(404).json({ success: false });

  if (toCents(Number(event.amount)) !== toCents(Number(order.total))) {
    return res.status(409).json({ success: false, message: 'Montant de paiement incohérent.' });
  }
  if (!event.payment_status) return res.status(200).json({ success: true, status: 'failed' });
  if (order.isPaid) return res.status(200).json({ success: true, status: 'paid' });
  if (order.status !== 'pending') return res.status(409).json({ success: false });

  const updated = await updateRows<OrderRow>('orders', { id: orderId }, {
    isPaid: true,
    paidAt: new Date().toISOString(),
    paymentStatus: 'collected',
    status: 'confirmed',
    paymentResult: { id: event.transaction_id?.toString(), status: 'SUCCESS' },
  });

  const saved = updated.find((row) => orderIdOf(row) === orderId);
  if (!saved) {
    const latest = await selectOne<OrderRow>('orders', { id: orderId });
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
  const userId = req.user?._id ? String(req.user._id) : '';
  if (!token || !userId) return res.status(404).json({ success: false, status: 'unknown' });

  const rows = await selectRows<OrderRow>('orders', { filters: { paymeeToken: token }, limit: 5 });
  const order = rows.find((row) => String(row.userId ?? row.user_id ?? '') === userId);
  if (!order) return res.status(404).json({ success: false, status: 'unknown' });
  return res.status(200).json({ success: true, status: order.isPaid ? 'paid' : 'pending', orderId: orderIdOf(order) });
};
