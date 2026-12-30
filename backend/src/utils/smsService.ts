import { logger } from './logger';
import { formatOrderReference } from './orderReference';

/**
 * SMS Service - Twilio integration for order notifications
 * Sends SMS alerts for order status changes
 */

interface SMSConfig {
  accountSid: string;
  authToken: string;
  phoneNumber: string;
}

// Mock Twilio for now - replace with real integration when credentials available
export class SMSService {
  private accountSid: string;
  private authToken: string;
  private phoneNumber: string;
  private isConfigured: boolean;

  constructor() {
    this.accountSid = process.env.TWILIO_ACCOUNT_SID || '';
    this.authToken = process.env.TWILIO_AUTH_TOKEN || '';
    this.phoneNumber = process.env.TWILIO_PHONE_NUMBER || '';
    this.isConfigured = !!(this.accountSid && this.authToken && this.phoneNumber);
  }

  /**
   * Envoyer SMS pour la confirmation de commande
   */
  async sendOrderConfirmationSMS(customerPhone: string, orderId: string, orderNumber?: number | null): Promise<boolean> {
    if (!this.validatePhoneNumber(customerPhone)) {
      logger.warn('Invalid phone number for SMS', { customerPhone });
      return false;
    }

    const message = `Merci ! Votre ${formatOrderReference(orderNumber).toLowerCase()} a été reçue. Suivi disponible sur rootproducts.tn`;

    return this.sendSMS(customerPhone, message, 'order_confirmation', orderId);
  }

  /**
   * Envoyer SMS pour mise à jour de statut de commande
   */
  async sendOrderStatusSMS(
    customerPhone: string,
    orderId: string,
    status: string,
    trackingNumber?: string,
    orderNumber?: number | null
  ): Promise<boolean> {
    if (!this.validatePhoneNumber(customerPhone)) {
      logger.warn('Invalid phone number for SMS', { customerPhone });
      return false;
    }

    const reference = formatOrderReference(orderNumber);
    let message = '';
    switch (status) {
      case 'confirmed':
        message = `${reference} confirmée. Préparation en cours...`;
        break;
      case 'shipped':
        message = `${reference} expédiée${trackingNumber ? ` - Suivi: ${trackingNumber}` : ''}`;
        break;
      case 'delivered':
        message = `${reference} livrée ! Merci pour votre achat.`;
        break;
      case 'cancelled':
        message = `${reference} annulée. Contactez-nous si vous avez des questions.`;
        break;
      default:
        return false;
    }

    return this.sendSMS(customerPhone, message, `order_${status}`, orderId);
  }

  /**
   * Envoyer SMS pour paiement reçu (COD)
   */
  async sendPaymentReceivedSMS(customerPhone: string, orderId: string, amount: number, orderNumber?: number | null): Promise<boolean> {
    if (!this.validatePhoneNumber(customerPhone)) {
      return false;
    }

    const message = `Paiement reçu pour ${formatOrderReference(orderNumber).toLowerCase()} (${amount.toFixed(2)} DT). Merci !`;
    return this.sendSMS(customerPhone, message, 'payment_received', orderId);
  }

  /**
   * Envoyer SMS générique
   */
  private async sendSMS(
    toNumber: string,
    messageText: string,
    messageType: string,
    orderId?: string
  ): Promise<boolean> {
    try {
      if (!this.isConfigured) {
        logger.warn('SMS not configured - skipping send', {
          to: toNumber,
          type: messageType,
          orderId,
        });
        return false;
      }

      // TODO: Intégrer Twilio SDK réelle
      // Pour maintenant, on simule juste l'envoi
      logger.info('SMS would be sent', {
        to: toNumber,
        message: messageText,
        type: messageType,
        orderId,
      });

      // Dans un cas réel:
      // const twilioClient = twilio(this.accountSid, this.authToken);
      // await twilioClient.messages.create({
      //   body: messageText,
      //   from: this.phoneNumber,
      //   to: toNumber,
      // });

      return true;
    } catch (error) {
      logger.error('Failed to send SMS', {
        to: toNumber,
        type: messageType,
        error: error instanceof Error ? error.message : error,
      });
      return false;
    }
  }

  /**
   * Valider le format du numéro de téléphone
   * Accepte les numéros Tunisiens (+216) et les formats locaux (9XXXXXXXX)
   */
  private validatePhoneNumber(phone: string): boolean {
    if (!phone) return false;

    // Nettoyer le numéro
    const cleaned = phone.replace(/\D/g, '');

    // Vérifier format: 8-15 chiffres
    return cleaned.length >= 8 && cleaned.length <= 15;
  }

  /**
   * Formater un numéro pour Twilio (+216XXXXXXXXX)
   */
  private formatPhoneForTwilio(phone: string): string {
    let cleaned = phone.replace(/\D/g, '');

    // Si commence par 216, ajouter +
    if (cleaned.startsWith('216')) {
      return `+${cleaned}`;
    }

    // Ajouter code tunisien
    return `+216${cleaned}`;
  }
}

export const smsService = new SMSService();
