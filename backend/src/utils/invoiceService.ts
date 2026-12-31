import PDFDocument from 'pdfkit';
import { Readable, PassThrough } from 'stream';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { logger } from './logger';

/**
 * L'ancien modèle et son stockage ne sont pas encore validés. Il faut une
 * modification de code et une revue métier/juridique explicites pour rétablir
 * l'émission ; aucune variable d'environnement ne peut lever cette suspension.
 * La lecture des fichiers historiques reste indépendante de cette garde.
 */
export class InvoiceIssuanceSuspendedError extends Error {
  readonly code = 'INVOICE_ISSUANCE_SUSPENDED';

  constructor() {
    super('Émission de nouvelles factures suspendue en attente de validation.');
    this.name = 'InvoiceIssuanceSuspendedError';
  }
}

const requireValidatedInvoiceModel = (): void => {
  throw new InvoiceIssuanceSuspendedError();
};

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
    shippingCost?: number;
    shippingAddress: {
      street?: string;
      city: string;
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
  requireValidatedInvoiceModel();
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
  doc.text(invoiceData.order.shippingAddress.country, pageWidth / 2);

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
    doc.text(Number(item.price).toFixed(3), col3, yPos, { width: 50, align: 'right' });
    doc.text(itemTotal.toFixed(3), col4, yPos, { width: 60, align: 'right' });

    yPos += 25;
    itemCount++;

    if (itemCount % itemsPerPage === 0 && itemCount < invoiceData.order.items.length) {
      doc.addPage();
      yPos = margin + 40;
    }
  }

  // Totaux cohérents avec les montants enregistrés par la RPC.
  yPos += 15;
  const subtotal = invoiceData.order.items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const discount = Number(invoiceData.order.discountApplied || 0);
  const shipping = Number(invoiceData.order.shippingCost || 0);
  const totals = [
    { label: 'Sous-total :', amount: subtotal },
    ...(discount > 0 ? [{ label: 'Réduction :', amount: -discount }] : []),
    { label: 'Livraison :', amount: shipping },
    { label: 'Total (DT) :', amount: Number(invoiceData.order.total) },
  ];
  for (const [index, line] of totals.entries()) {
    const isTotal = index === totals.length - 1;
    doc.fontSize(isTotal ? 11 : 9).font(isTotal ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000');
    doc.text(line.label, col3 - 35, yPos, { width: 85, align: 'right' });
    doc.text(line.amount.toFixed(3), col4, yPos, { width: 60, align: 'right' });
    yPos += 20;
  }

  // Payment info
  yPos += 20;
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
    .text('Merci de votre confiance ! Root Products - © 2026', margin, doc.page.height - 50, {
      width: usableWidth,
      align: 'center',
    });
};

export const generateInvoicePDF = (invoiceData: InvoiceData): Readable => {
  requireValidatedInvoiceModel();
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
