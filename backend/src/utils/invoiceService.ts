import PDFDocument from 'pdfkit';
import { Readable, PassThrough } from 'stream';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { logger } from './logger';
import { BRAND_NAME } from '../config/brand';

interface InvoiceData {
  invoiceNumber: string;
  invoiceDate: Date;
  order: {
    _id: string;
    items: Array<{
      name: string;
      quantity: number;
      price: number;
      variationWeight?: string;
    }>;
    total: number;
    discountApplied?: number;
    /** Frais de livraison réellement facturés (0 si offerts). */
    shippingCost?: number;
    shippingMethod?: string;
    /** Destinataire réel de la livraison (peut différer du titulaire du compte). */
    customerName?: string;
    customerPhone?: string;
    shippingAddress: {
      street?: string;
      city: string;
      governorate?: string;
      postalCode: string;
      country: string;
    };
    paymentMethod?: string;
    trackingNumber?: string;
  };
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
}

// Répertoire des factures : créé paresseusement au moment de la génération.
// IMPORTANT (Vercel serverless) : le FS est en lecture seule hors /tmp.
// L'ancien mkdirSync au chargement du module faisait crasher la fonction
// au démarrage (500 plateforme sur toutes les routes API). Repli sur /tmp.
const getInvoicesDir = (): string => {
  const preferred = path.join(process.cwd(), 'invoices');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'invoices');
    try { fs.mkdirSync(fallback, { recursive: true }); } catch { /* ignoré */ }
    return fallback;
  }
};

/**
 * Générer et sauvegarder un PDF de facture
 * Retourne le chemin du fichier sauvegardé
 */
export const generateAndSaveInvoicePDF = async (invoiceData: InvoiceData): Promise<string> => {
  const fileName = `${invoiceData.invoiceNumber}.pdf`;
  const filePath = path.join(getInvoicesDir(), fileName);

  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(filePath);

    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
    });

    doc.pipe(stream);

    // Draw PDF content (reuse the same logic)
    drawInvoiceContent(doc, invoiceData);

    doc.end();

    stream.on('finish', () => {
      logger.info('Invoice PDF saved', { filePath, invoiceNumber: invoiceData.invoiceNumber });
      resolve(filePath);
    });

    stream.on('error', (err) => {
      logger.error('Failed to save invoice PDF', { filePath, error: err.message });
      reject(err);
    });
  });
};

/**
 * Récupérer un fichier de facture pour téléchargement
 */
export const getInvoiceFile = (invoiceNumber: string): string | null => {
  const filePath = path.join(getInvoicesDir(), `${invoiceNumber}.pdf`);
  if (fs.existsSync(filePath)) {
    return filePath;
  }
  return null;
};

/**
 * Stream un PDF de facture pour téléchargement
 */
export const streamInvoicePDF = (invoiceNumber: string): Readable | null => {
  const filePath = getInvoiceFile(invoiceNumber);
  if (!filePath) {
    return null;
  }
  return fs.createReadStream(filePath);
};

/**
 * Dessiner le contenu d'une facture PDF
 */
const drawInvoiceContent = (doc: PDFKit.PDFDocument, invoiceData: InvoiceData): void => {
  const company = {
    name: process.env.COMPANY_LEGAL_NAME || 'ROOT history',
    address: process.env.COMPANY_ADDRESS || '[À COMPLÉTER]',
    phone: process.env.COMPANY_PHONE || '[À COMPLÉTER]',
    email: process.env.COMPANY_EMAIL || '[À COMPLÉTER]',
    website: process.env.FRONTEND_URL || '[À COMPLÉTER]',
  };

  const pageWidth = doc.page.width;
  const margin = 40;
  const usableWidth = pageWidth - 2 * margin;

  // Header
  doc.fontSize(20).font('Helvetica-Bold').text(company.name, margin, margin);
  doc.fontSize(10).font('Helvetica').text(company.address, margin, margin + 25);
  doc.fontSize(9).text(company.phone, margin);
  doc.text(company.email, margin);
  doc.text(company.website, margin);

  // Invoice title and number
  doc
    .fontSize(14)
    .font('Helvetica-Bold')
    .text('FACTURE', pageWidth - margin - 100, margin, { width: 100, align: 'right' });

  doc.fontSize(10).font('Helvetica').text(`N°: ${invoiceData.invoiceNumber}`, pageWidth - margin - 100, margin + 25, {
    width: 100,
    align: 'right',
  });

  const invoiceDateStr = new Date(invoiceData.invoiceDate).toLocaleDateString('fr-FR');
  doc.text(`Date: ${invoiceDateStr}`, pageWidth - margin - 100, margin + 45, {
    width: 100,
    align: 'right',
  });

  // Customer info
  doc.fontSize(11).font('Helvetica-Bold').text('Client:', margin, 130);
  doc
    .fontSize(10)
    .font('Helvetica')
    .text(`${invoiceData.customer.firstName} ${invoiceData.customer.lastName}`, margin, 150);
  doc.text(invoiceData.customer.email, margin);
  if (invoiceData.customer.phone) {
    doc.text(invoiceData.customer.phone, margin);
  }

  // Shipping address
  doc.fontSize(11).font('Helvetica-Bold').text('Adresse de livraison:', pageWidth / 2, 130);
  doc
    .fontSize(10)
    .font('Helvetica')
    .text(
      invoiceData.order.shippingAddress.street || '',
      pageWidth / 2,
      150,
      { width: usableWidth / 2 - 20 }
    );
  doc.text(
    `${invoiceData.order.shippingAddress.postalCode} ${invoiceData.order.shippingAddress.city}`,
    pageWidth / 2
  );
  if (invoiceData.order.shippingAddress.governorate) {
    doc.text(`Gouvernorat : ${invoiceData.order.shippingAddress.governorate}`, pageWidth / 2);
  }
  doc.text(invoiceData.order.shippingAddress.country, pageWidth / 2);

  // Destinataire réel : indispensable au livreur quand la commande est payée
  // à la livraison (le titulaire du compte n'est pas toujours celui qui reçoit).
  if (invoiceData.order.customerName || invoiceData.order.customerPhone) {
    doc.text(`Destinataire : ${invoiceData.order.customerName || '—'}`, pageWidth / 2);
  }
  if (invoiceData.order.customerPhone) {
    doc.text(`Téléphone : ${invoiceData.order.customerPhone}`, pageWidth / 2);
  }

  // Items table
  const tableTop = 240;
  const col1 = margin;
  const col2 = margin + 280;
  const col3 = margin + 380;
  const col4 = margin + 450;

  // Table header
  doc
    .fontSize(10)
    .font('Helvetica-Bold')
    .rect(col1 - 5, tableTop, usableWidth + 10, 25)
    .fillAndStroke('#f0f0f0', '#666');

  doc.fontSize(10).font('Helvetica-Bold').fillColor('#000');
  doc.text('Produit', col1, tableTop + 7, { width: 250 });
  doc.text('Qté', col2, tableTop + 7, { width: 80, align: 'center' });
  doc.text('P.U. (DT)', col3, tableTop + 7, { width: 50, align: 'right' });
  doc.text('Total (DT)', col4, tableTop + 7, { width: 60, align: 'right' });

  // Items
  let yPos = tableTop + 35;
  const itemsPerPage = 10;
  let itemCount = 0;

  for (const item of invoiceData.order.items) {
    const itemTotal = item.quantity * item.price;
    const productName = invoiceData.order.items[itemCount].variationWeight
      ? `${item.name} (${invoiceData.order.items[itemCount].variationWeight})`
      : item.name;

    doc.fontSize(9).font('Helvetica').fillColor('#000');
    doc.text(productName, col1, yPos, { width: 250 });
    doc.text(item.quantity.toString(), col2, yPos, { width: 80, align: 'center' });
    doc.text(item.price.toFixed(2), col3, yPos, { width: 50, align: 'right' });
    doc.text(itemTotal.toFixed(2), col4, yPos, { width: 60, align: 'right' });

    yPos += 25;
    itemCount++;

    if (itemCount % itemsPerPage === 0 && itemCount < invoiceData.order.items.length) {
      doc.addPage();
      yPos = margin + 40;
    }
  }

  // Totals section
  yPos += 15;
  const totalsSectionY = yPos;

  // Le sous-total est la somme des lignes : le total enregistré contient
  // désormais les frais de livraison, on ne peut donc plus le déduire.
  const itemsSubtotal = invoiceData.order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const shippingCost = Number(invoiceData.order.shippingCost ?? 0);
  const discount = Number(invoiceData.order.discountApplied ?? 0);

  let lineY = totalsSectionY;
  const totalLine = (label: string, value: string, color = '#000000') => {
    doc.fontSize(10).font('Helvetica').fillColor('#000');
    doc.text(label, col3 - 20, lineY, { width: 70, align: 'right' });
    doc.fillColor(color).text(value, col4, lineY, { width: 60, align: 'right' });
    lineY += 20;
  };

  totalLine('Sous-total:', itemsSubtotal.toFixed(2));
  totalLine(
    'Livraison:',
    shippingCost > 0 ? shippingCost.toFixed(2) : 'Offerte',
    shippingCost > 0 ? '#000000' : '#28a745',
  );
  if (discount > 0) {
    totalLine('Réduction:', `-${discount.toFixed(2)}`, '#28a745');
  }

  // Total
  doc
    .fontSize(12)
    .font('Helvetica-Bold')
    .fillColor('#000')
    .rect(col3 - 5, lineY + 3, 120, 25)
    .fillAndStroke('#f0f0f0', '#333');

  doc.fontSize(12).font('Helvetica-Bold').fillColor('#000');
  doc.text('Total (DT):', col3 - 20, lineY + 8, { width: 70, align: 'right' });
  doc.text(invoiceData.order.total.toFixed(2), col4, lineY + 8, { width: 60, align: 'right' });
  yPos = lineY + 8;

  // Payment info
  yPos = totalsSectionY + 80;
  doc.fontSize(10).font('Helvetica-Bold').text('Informations de paiement:', margin, yPos);
  doc.fontSize(9).font('Helvetica');
  doc.text(`Méthode: ${invoiceData.order.paymentMethod === 'cod' ? 'Paiement à la livraison' : invoiceData.order.paymentMethod || 'À déterminer'}`, margin, yPos + 20);

  if (invoiceData.order.trackingNumber) {
    doc.text(`N° de suivi: ${invoiceData.order.trackingNumber}`, margin, yPos + 40);
  }

  // Footer
  doc
    .fontSize(8)
    .fillColor('#999')
    .text(`Merci de votre confiance ! ${BRAND_NAME} - © 2026`, margin, doc.page.height - 50, {
      width: usableWidth,
      align: 'center',
    });
};

export const generateInvoicePDF = (invoiceData: InvoiceData): Readable => {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 40,
  });

  drawInvoiceContent(doc, invoiceData);

  doc.end();
  return doc as any;
};

/**
 * Generate invoice number based on order ID and date
 * Format: INV-YYYY-MM-XXXXX (last 5 chars of order ID)
 */
export const generateInvoiceNumber = (orderId: string): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const orderIdSuffix = orderId.slice(-5).toUpperCase();
  return `INV-${year}-${month}-${orderIdSuffix}`;
};
