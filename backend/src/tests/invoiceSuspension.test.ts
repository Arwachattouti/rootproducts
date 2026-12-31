import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it, jest } from '@jest/globals';
import {
  generateAndSaveInvoicePDF,
  generateInvoicePDF,
  streamInvoicePDF,
} from '../utils/invoiceService';

const invoice = {
  invoiceNumber: 'INV-EXEMPLE',
  invoiceDate: new Date('2026-12-30T12:00:00Z'),
  order: {
    _id: 'commande-test',
    items: [{ name: 'Produit test', quantity: 1, price: 5 }],
    total: 5,
    shippingAddress: { street: 'Rue fictive', city: 'Ville', postalCode: '0000', country: 'Tunisie' },
  },
  customer: { firstName: 'Client', lastName: 'Test', email: 'test@example.test' },
};

describe('suspension de l’émission des factures', () => {
  it('refuse les deux points de génération avant toute écriture, même si une identité est configurée', async () => {
    const originalName = process.env.COMPANY_LEGAL_NAME;
    const originalFlag = process.env.INVOICE_ISSUANCE_ENABLED;
    process.env.COMPANY_LEGAL_NAME = 'Société de test';
    process.env.INVOICE_ISSUANCE_ENABLED = 'true';
    const createWriteStream = jest.spyOn(fs, 'createWriteStream');
    const mkdir = jest.spyOn(fs, 'mkdirSync');
    try {
      await expect(generateAndSaveInvoicePDF(invoice)).rejects.toMatchObject({ code: 'INVOICE_ISSUANCE_SUSPENDED' });
      expect(() => generateInvoicePDF(invoice)).toThrow('Émission de nouvelles factures suspendue');
      expect(createWriteStream).not.toHaveBeenCalled();
      expect(mkdir).not.toHaveBeenCalled();
    } finally {
      createWriteStream.mockRestore();
      mkdir.mockRestore();
      if (originalName === undefined) delete process.env.COMPANY_LEGAL_NAME;
      else process.env.COMPANY_LEGAL_NAME = originalName;
      if (originalFlag === undefined) delete process.env.INVOICE_ISSUANCE_ENABLED;
      else process.env.INVOICE_ISSUANCE_ENABLED = originalFlag;
    }
  });

  it('préserve et permet toujours de lire un fichier historique présent', async () => {
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'root-invoice-test-'));
    const invoicesDir = path.join(temporary, 'invoices');
    fs.mkdirSync(invoicesDir);
    const oldFile = path.join(invoicesDir, 'INV-ANCIEN.pdf');
    const contents = Buffer.from('%PDF-1.4\nfacture historique de test\n');
    fs.writeFileSync(oldFile, contents);
    const cwd = jest.spyOn(process, 'cwd').mockReturnValue(temporary);
    try {
      await expect(generateAndSaveInvoicePDF(invoice)).rejects.toMatchObject({ code: 'INVOICE_ISSUANCE_SUSPENDED' });
      const stream = streamInvoicePDF('INV-ANCIEN');
      expect(stream).not.toBeNull();
      const chunks: Buffer[] = [];
      for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
      expect(Buffer.concat(chunks)).toEqual(contents);
      expect(fs.readdirSync(invoicesDir)).toEqual(['INV-ANCIEN.pdf']);
      expect(fs.readFileSync(oldFile)).toEqual(contents);
    } finally {
      cwd.mockRestore();
      fs.rmSync(temporary, { recursive: true, force: true });
    }
  });
});
