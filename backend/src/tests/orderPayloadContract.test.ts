/**
 * Contrat entre le tunnel de commande et l'API.
 *
 * P0-1 / P0-2 / P0-7 (audit Phase 1) : le tunnel envoyait le nom, le téléphone et
 * la ville sans que le serveur les accepte (schéma `.strict()`), et le total
 * enregistré ne contenait jamais les frais de livraison. Ces tests figent ce que
 * le navigateur envoie et ce que le service transmet à la RPC `create_order`.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const rpcCalls: { name: string; params: Record<string, unknown> }[] = [];

jest.mock('../db/supabaseRest', () => ({
  // Même conversion que le module réel (snake_case → camelCase).
  toApiRow: (row: Record<string, any>) => row,
  callRpc: jest.fn(async (name: string, params: Record<string, unknown>) => {
    rpcCalls.push({ name, params });
    return {
      id: 'order-1',
      user_id: 'user-1',
      items: [],
      total: 25,
      status: 'pending',
      shipping_address: {},
      shipping_cost: 5,
      shipping_method: 'express',
      customer_name: params.p_customer_name,
      customer_phone: params.p_customer_phone,
    };
  }),
  selectOne: jest.fn(async () => null),
  selectRows: jest.fn(async () => []),
  insertRow: jest.fn(async () => ({})),
  updateRows: jest.fn(async () => [{}]),
  deleteRows: jest.fn(async () => true),
}));

jest.mock('../utils/invoiceService', () => ({ generateAndSaveInvoicePDF: jest.fn(async () => true) }));
jest.mock('../utils/emailService', () => ({ sendOrderConfirmationEmail: jest.fn(async () => true) }));
jest.mock('../utils/smsService', () => ({ sendOrderConfirmationSMS: jest.fn(async () => true) }));

import { OrderService } from '../services/OrderService';
import { validateCreateOrder } from '../validations/OrderValidation';

/** Payload tel que `Paiement.tsx` l'envoie désormais. */
const tunnelPayload = {
  items: [{ product: '0f8fad5b-d9cb-469f-a165-70867728950e', name: 'Mloukhia', quantity: 2, price: 12.5 }],
  shippingAddress: {
    address: '12 rue de Marseille',
    city: 'Tunis',
    governorate: 'Tunis',
    postalCode: '1001',
    country: 'Tunisie',
  },
  customerName: 'Ahmed Ben Salem',
  customerPhone: '98 123 456',
  shippingMethod: 'express' as const,
  couponCode: '',
  discountApplied: 0,
  idempotencyKey: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
};

describe('payload du tunnel → RPC create_order', () => {
  beforeEach(() => {
    rpcCalls.length = 0;
  });

  it('transmet le destinataire, le gouvernorat et le mode de livraison', async () => {
    const validation = validateCreateOrder(tunnelPayload);
    expect(validation.success).toBe(true);
    if (!validation.success) return;

    await new OrderService().createOrder('user-1', validation.data as any);

    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0].name).toBe('create_order');
    expect(rpcCalls[0].params.p_customer_name).toBe('Ahmed Ben Salem');
    expect(rpcCalls[0].params.p_customer_phone).toBe('21698123456');
    expect(rpcCalls[0].params.p_shipping_method).toBe('express');
    expect((rpcCalls[0].params.p_shipping_address as any).governorate).toBe('Tunis');
  });

  it('retombe sur le mode standard quand le client n’a rien choisi', async () => {
    const { shippingMethod, ...withoutMethod } = tunnelPayload;
    const validation = validateCreateOrder(withoutMethod);
    expect(validation.success).toBe(true);
    if (!validation.success) return;

    await new OrderService().createOrder('user-1', validation.data as any);
    expect(rpcCalls[0].params.p_shipping_method).toBe('standard');
  });

  it('n’envoie aucun destinataire inventé quand le client n’en fournit pas', async () => {
    const { customerName, customerPhone, ...withoutRecipient } = tunnelPayload;
    const validation = validateCreateOrder(withoutRecipient);
    expect(validation.success).toBe(true);
    if (!validation.success) return;

    await new OrderService().createOrder('user-1', validation.data as any);
    expect(rpcCalls[0].params.p_customer_name).toBeNull();
    expect(rpcCalls[0].params.p_customer_phone).toBeNull();
  });
});

describe('migration : frais de livraison enregistrés', () => {
  it('la RPC calcule le total avec les frais et les stocke', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const sql = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migrations/202612060001_order_recipient_and_shipping.sql'),
      'utf8',
    );
    // Le total enregistré doit inclure les frais, sinon la facture ment.
    expect(sql).toMatch(/amount_after_discount \+ shipping/);
    expect(sql).toMatch(/shipping_cost/);
    expect(sql).toMatch(/express_shipping_cost/);
    // Retour arrière documenté (migration réversible exigée).
    expect(sql).toMatch(/drop column if exists shipping_cost/);
  });
});
