import nodemailer from 'nodemailer';
import { logger } from './logger';
import { formatOrderReference } from './orderReference';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

let transporter: nodemailer.Transporter | null = null;

const initializeTransporter = () => {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
};

const sendEmail = async (options: EmailOptions) => {
  try {
    const t = initializeTransporter();
    await t.sendMail({
      from: process.env.EMAIL_FROM || 'Root Products <noreply@rootproducts.com>',
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
    logger.info(`Email sent to ${options.to}`, { subject: options.subject });
  } catch (error) {
    logger.error(`Failed to send email to ${options.to}`, { error, subject: options.subject });
  }
};

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char] || char));

export const sendContactMessageEmail = async (message: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<boolean> => {
  const to = process.env.CONTACT_INBOX || process.env.SMTP_USER;
  if (!to || !process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    logger.warn('Contact email is not configured; message remains stored in the CRM.');
    return false;
  }

  const safe = {
    name: escapeHtml(message.name),
    email: escapeHtml(message.email),
    subject: escapeHtml(message.subject),
    message: escapeHtml(message.message).replace(/\n/g, '<br>'),
  };
  try {
    const transporter = initializeTransporter();
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to,
      replyTo: message.email,
      subject: `Nouveau message du site : ${message.subject}`,
      html: `<h1>Nouveau message du formulaire de contact</h1><p><strong>Nom :</strong> ${safe.name}</p><p><strong>E-mail :</strong> ${safe.email}</p><p><strong>Sujet :</strong> ${safe.subject}</p><p>${safe.message}</p>`,
    });
    return true;
  } catch (error) {
    logger.error('Contact notification email failed; message remains stored in the CRM.', { error });
    return false;
  }
};

export const sendPasswordResetEmail = async (email: string, resetUrl: string): Promise<boolean> => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return false;
  try {
    const transporter = initializeTransporter();
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: email,
      subject: 'Réinitialisation de votre mot de passe ROOT history',
      html: `<p>Une demande de réinitialisation du mot de passe a été reçue.</p><p><a href="${resetUrl}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans 30 minutes. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>`,
    });
    return true;
  } catch (error) {
    logger.error('Password reset email could not be sent.', { error });
    return false;
  }
};

export const sendOrderConfirmationEmail = async (order: any, user: any) => {
  const reference = formatOrderReference(order.orderNumber, order.isDemo);
  const subtotal = order.items.reduce((sum: number, item: any) => sum + Number(item.price) * Number(item.quantity), 0);
  const itemsList = order.items
    .map(
      (item: any) =>
        `<tr>
        <td style="padding: 10px; border-bottom: 1px solid #ddd;">${escapeHtml(String(item.name || 'Produit'))}${item.variationWeight ? ` (${escapeHtml(String(item.variationWeight))})` : ''}</td>
        <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
        <td style="padding: 10px; border-bottom: 1px solid #ddd; text-align: right;">${item.price} DT</td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; color: #333; line-height: 1.6; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { padding: 20px; }
          .order-info { background: #f9f9f9; padding: 15px; border-radius: 4px; margin: 15px 0; }
          .order-info p { margin: 8px 0; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; }
          table th { background: #f0f0f0; padding: 12px; text-align: left; font-weight: bold; }
          .total { font-size: 18px; font-weight: bold; color: #667eea; text-align: right; margin: 20px 0; }
          .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd; }
          .btn { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; margin-top: 15px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📦 Commande Confirmée</h1>
            <p>Merci de votre confiance !</p>
          </div>
          <div class="content">
            <p>Bonjour ${escapeHtml(String(user.firstName || user.name || 'Cher client'))},</p>
            <p>Votre commande a été reçue avec succès et est en attente de confirmation.</p>

            <div class="order-info">
              <p><strong>Référence de commande:</strong> ${escapeHtml(reference)}</p>
              <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString('fr-FR')}</p>
              <p><strong>Statut:</strong> En attente</p>
              <p><strong>Méthode de paiement:</strong> Paiement à la livraison (COD)</p>
            </div>

            <h3>Articles commandés:</h3>
            <table>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th style="text-align: center;">Quantité</th>
                  <th style="text-align: right;">Prix unitaire</th>
                </tr>
              </thead>
              <tbody>
                ${itemsList}
              </tbody>
            </table>

            <div style="text-align: right;">
              <p><strong>Sous-total:</strong> ${subtotal.toFixed(3)} DT</p>
              ${Number(order.discountApplied) > 0 ? `<p style="color: green;"><strong>Réduction:</strong> -${Number(order.discountApplied).toFixed(3)} DT</p>` : ''}
              <p><strong>Livraison:</strong> ${Number(order.shippingCost || 0).toFixed(3)} DT</p>
              <div class="total">Total: ${Number(order.total).toFixed(3)} DT</div>
            </div>

            <div class="order-info">
              <p><strong>Adresse de livraison:</strong></p>
              <p>
                ${escapeHtml(String(order.shippingAddress.street || ''))}<br>
                ${escapeHtml(String(order.shippingAddress.postalCode || ''))} ${escapeHtml(String(order.shippingAddress.city || ''))}<br>
                ${escapeHtml(String(order.shippingAddress.country || ''))}
              </p>
            </div>

            <p>Vous recevrez un email de confirmation dès que votre commande sera traitée.</p>
            <p style="color: #666; font-size: 14px;">
              ⏱ Délai de livraison estimé: <strong>3-5 jours ouvrables</strong>
            </p>

            <p>Merci de votre achat !</p>
            <p>L'équipe Root Products</p>
          </div>
          <div class="footer">
            <p>Ce message a été envoyé à ${escapeHtml(String(user.email))}</p>
            <p>© 2026 Root Products. Tous droits réservés.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  await sendEmail({
    to: user.email,
    subject: `${reference} - Confirmée`,
    html,
  });
};

export const sendOrderStatusEmail = async (order: any, user: any, newStatus: string) => {
  const reference = formatOrderReference(order.orderNumber, order.isDemo);
  const statusMessages: { [key: string]: { icon: string; message: string } } = {
    confirmed: {
      icon: '✅',
      message: 'Votre commande a été confirmée et est en cours de préparation.',
    },
    shipped: {
      icon: '🚚',
      message: `Votre commande est en livraison. Numéro de suivi: ${order.trackingNumber || 'À venir'}`,
    },
    delivered: {
      icon: '🎉',
      message: 'Votre commande a été livrée avec succès !',
    },
    cancelled: {
      icon: '❌',
      message: 'Votre commande a été annulée.',
    },
  };

  const status = statusMessages[newStatus] || { icon: '📦', message: 'Statut mis à jour.' };

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; color: #333; line-height: 1.6; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
          .status-badge { display: inline-block; background: #667eea; color: white; padding: 10px 20px; border-radius: 20px; margin: 15px 0; font-size: 16px; }
          .content { padding: 20px; }
          .order-info { background: #f9f9f9; padding: 15px; border-radius: 4px; margin: 15px 0; }
          .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd; }
          .timeline { border-left: 3px solid #667eea; padding-left: 20px; margin: 20px 0; }
          .timeline-item { padding: 10px 0; position: relative; margin-left: -11.5px; }
          .timeline-item:before { content: '●'; position: absolute; left: -8px; color: #667eea; font-size: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${status.icon} Mise à jour de votre commande</h1>
          </div>
          <div class="content">
            <p>Bonjour ${user.name || 'Cher client'},</p>

            <div style="text-align: center;">
              <div class="status-badge">${newStatus.toUpperCase()}</div>
            </div>

            <p>${status.message}</p>

            <div class="order-info">
              <p><strong>Référence de commande:</strong> ${escapeHtml(reference)}</p>
              <p><strong>Date de la commande:</strong> ${new Date(order.createdAt).toLocaleDateString('fr-FR')}</p>
              <p><strong>Montant total:</strong> ${order.total} DT</p>
              ${order.trackingNumber ? `<p><strong>Numéro de suivi:</strong> ${order.trackingNumber}</p>` : ''}
            </div>

            <h3>Vous pouvez suivre votre commande:</h3>
            <p>Connectez-vous à votre compte pour consulter l'état détaillé de votre commande.</p>

            <p style="color: #666; font-size: 14px;">
              Questions? Consultez notre page de contact ou répondez à cet email.
            </p>

            <p>Merci de votre confiance !</p>
            <p>L'équipe Root Products</p>
          </div>
          <div class="footer">
            <p>Ce message a été envoyé à ${user.email}</p>
            <p>© 2026 Root Products. Tous droits réservés.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  await sendEmail({
    to: user.email,
    subject: `${reference} - ${newStatus === 'confirmed' ? 'Confirmée' : newStatus === 'shipped' ? 'En livraison' : newStatus === 'delivered' ? 'Livrée' : 'Mise à jour'}`,
    html,
  });
};

export const sendLowStockAlertEmail = async (product: any, alert: any) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@rootproducts.com';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; color: #333; line-height: 1.6; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
          .header { background: #ff6b6b; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }
          .alert-badge { display: inline-block; background: ${alert.severity === 'high' ? '#ff6b6b' : '#ffa500'}; color: white; padding: 10px 20px; border-radius: 20px; margin: 15px 0; font-size: 16px; font-weight: bold; }
          .content { padding: 20px; }
          .product-info { background: #f9f9f9; padding: 15px; border-radius: 4px; margin: 15px 0; }
          .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd; }
          .action-button { background: #667eea; color: white; padding: 12px 24px; border-radius: 4px; text-decoration: none; display: inline-block; margin: 15px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⚠️ Alerte Stock Bas</h1>
          </div>
          <div class="content">
            <p>Bonjour,</p>
            <p>Un produit est en stock faible et nécessite votre attention.</p>

            <div style="text-align: center;">
              <div class="alert-badge">${alert.severity.toUpperCase()} - ${alert.alertType === 'out_of_stock' ? 'RUPTURE DE STOCK' : 'STOCK BAS'}</div>
            </div>

            <div class="product-info">
              <p><strong>Produit:</strong> ${product.name}</p>
              <p><strong>SKU:</strong> ${product.sku || 'N/A'}</p>
              <p><strong>Catégorie:</strong> ${product.category}</p>
              <p><strong>Stock actuel:</strong> ${alert.currentStock} unités</p>
              <p><strong>Seuil d'alerte:</strong> ${alert.alertThreshold} unités</p>
              <p><strong>Date:</strong> ${new Date().toLocaleDateString('fr-FR')}</p>
            </div>

            <p style="color: #666;">
              ${alert.alertType === 'out_of_stock'
                ? 'Ce produit est en rupture de stock et nécessite un réapprovisionnement urgent.'
                : 'Ce produit est proche de la rupture de stock. Veuillez planifier un réapprovisionnement.'}
            </p>

            <p><a href="${process.env.ADMIN_URL || 'https://rootproducts.tn/admin'}/inventory" class="action-button">Gérer l'inventaire</a></p>

            <p style="color: #999; font-size: 13px; margin-top: 30px;">
              Cette alerte a été générée automatiquement par le système d'inventaire Root Products.
            </p>
          </div>
          <div class="footer">
            <p>© 2026 Root Products. Tous droits réservés.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  await sendEmail({
    to: adminEmail,
    subject: `🔴 Alerte Stock - ${product.name} (${alert.currentStock} unités)`,
    html,
  });
};
