import { describe, expect, it, jest, beforeEach } from '@jest/globals';

// Le setup global simule les notifications ; ici on teste leurs vrais messages
// sans réseau, avec un transport d'e-mail entièrement factice.
jest.unmock('../utils/emailService');
jest.unmock('../utils/smsService');
const mockSendMail = jest.fn(async (_options: any) => ({}));
jest.mock('nodemailer', () => ({
  __esModule: true,
  default: { createTransport: () => ({ sendMail: (...args: [any]) => mockSendMail(...args) }) },
}));

import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../utils/emailService';
import { SMSService } from '../utils/smsService';
import { formatOrderReference } from '../utils/orderReference';

const order = {
  _id: 'technical-uuid', orderNumber: 12, createdAt: '2026-12-30T10:00:00Z',
  items: [{ name: 'Produit', price: 5, quantity: 2 }], total: 10, shippingCost: 0,
  shippingAddress: { street: 'Rue test', postalCode: '1000', city: 'Tunis', country: 'Tunisie' },
};
const user = { firstName: 'Amina', email: 'amina@example.test' };

beforeEach(() => { mockSendMail.mockClear(); });

describe('référence publique dans les notifications', () => {
  it('formate uniquement un numéro valide et distingue les démos', () => {
    expect(formatOrderReference(1)).toBe('Commande n°1');
    expect(formatOrderReference('12')).toBe('Commande n°12');
    expect(formatOrderReference(undefined)).toBe('Commande');
    expect(formatOrderReference('technical-uuid')).toBe('Commande');
    expect(formatOrderReference(1, true)).toBe('Commande de démonstration');
  });

  it('utilise le numéro lisible dans les emails de confirmation et de statut', async () => {
    await sendOrderConfirmationEmail(order, user);
    await sendOrderStatusEmail(order, user, 'shipped');
    expect(mockSendMail).toHaveBeenCalledTimes(2);
    const [confirmation] = mockSendMail.mock.calls[0];
    expect(confirmation.subject).toContain('Enregistrée');
    expect(confirmation.html).toContain('Commande enregistrée');
    expect(confirmation.html).not.toMatch(/3-5 jours|délai de livraison estimé|vous recevrez un email/i);
    for (const [message] of mockSendMail.mock.calls) {
      expect(message.subject).toContain('Commande n°12');
      expect(message.html).toContain('Commande n°12');
      expect(message.subject).not.toContain(order._id);
      expect(message.html).not.toContain(order._id);
    }
  });

  it('conserve l’UUID pour la traçabilité SMS sans l’inclure dans les messages', async () => {
    const sms = new SMSService();
    const send = jest.fn(async (..._args: any[]) => true);
    (sms as any).sendSMS = send;
    await sms.sendOrderConfirmationSMS('20123456', order._id, order.orderNumber);
    await sms.sendOrderStatusSMS('20123456', order._id, 'shipped', 'COLIS', order.orderNumber);
    await sms.sendPaymentReceivedSMS('20123456', order._id, 10, order.orderNumber);
    expect(send).toHaveBeenCalledTimes(3);
    for (const args of send.mock.calls) {
      expect(String(args[1]).toLowerCase()).toContain('commande n°12');
      expect(args[1]).not.toContain(order._id);
      expect(args[3]).toBe(order._id);
    }
  });
});
