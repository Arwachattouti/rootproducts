import mongoose, { Document, Schema } from 'mongoose';

export interface ISettings extends Document {
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  emailNotifications: boolean;
  orderNotifications: boolean;
  stockAlerts: boolean;
  newsletterEnabled: boolean;
  freeShippingThreshold: number;
  standardShippingCost: number;
  expressShippingCost: number;
  acceptCreditCards: boolean;
  acceptPaypal: boolean;
  acceptBankTransfer: boolean;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  twoFactorAuth: boolean;
  sessionTimeout: number;
  passwordPolicy: string;
}

const settingsSchema = new Schema<ISettings>({
  // General Settings
  siteName: { type: String, default: 'ROOT history' },
  siteDescription: { type: String, default: 'Mloukhia authentique tunisienne' },
  contactEmail: { type: String, default: '[À COMPLÉTER]' },
  contactPhone: { type: String, default: '[À COMPLÉTER]' },
  address: { type: String, default: '[À COMPLÉTER]' },

  // Notifications
  emailNotifications: { type: Boolean, default: true },
  orderNotifications: { type: Boolean, default: true },
  stockAlerts: { type: Boolean, default: true },
  newsletterEnabled: { type: Boolean, default: true },

  // Shipping
  freeShippingThreshold: { type: Number, default: 25 },
  standardShippingCost: { type: Number, default: 5 },
  expressShippingCost: { type: Number, default: 10 },

  // Payment
  acceptCreditCards: { type: Boolean, default: true },
  acceptPaypal: { type: Boolean, default: false },
  acceptBankTransfer: { type: Boolean, default: true },

  // SEO
  metaTitle: { type: String, default: 'ROOT history - Mloukhia Authentique Tunisienne' },
  metaDescription: { type: String, default: 'Découvrez notre mloukhia premium, cultivée selon les traditions ancestrales tunisiennes.' },
  metaKeywords: { type: String, default: 'mloukhia, tunisie, bio, authentique, tradition' },

  // Security
  twoFactorAuth: { type: Boolean, default: false },
  sessionTimeout: { type: Number, default: 30 },
  passwordPolicy: { type: String, default: 'medium' },
}, {
  timestamps: true
});

const SettingsModel = mongoose.model<ISettings>('Settings', settingsSchema);

export default SettingsModel;
