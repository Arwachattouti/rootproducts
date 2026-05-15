import mongoose, { Document, Schema } from 'mongoose';

export interface IInventoryAlert extends Document {
  product: mongoose.Schema.Types.ObjectId;
  variation?: mongoose.Schema.Types.ObjectId;
  currentStock: number;
  alertThreshold: number;
  alertType: 'low_stock' | 'out_of_stock';
  severity: 'low' | 'medium' | 'high';
  acknowledged: boolean;
  acknowledgedBy?: mongoose.Schema.Types.ObjectId;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryAlertSchema: Schema = new Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variation: {
      type: mongoose.Schema.Types.ObjectId,
      required: false,
    },
    currentStock: {
      type: Number,
      required: true,
      default: 0,
    },
    alertThreshold: {
      type: Number,
      required: true,
      default: 10,
    },
    alertType: {
      type: String,
      enum: ['low_stock', 'out_of_stock'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      required: true,
      default: 'medium',
    },
    acknowledged: {
      type: Boolean,
      default: false,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    acknowledgedAt: {
      type: Date,
    },
    resolvedAt: {
      type: Date,
    },
    notes: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// Index pour recherche rapide des alertes non traitées
InventoryAlertSchema.index({ acknowledged: 1, createdAt: -1 });
InventoryAlertSchema.index({ product: 1, alertType: 1 });
InventoryAlertSchema.index({ severity: 1, acknowledged: 1 });

const InventoryAlertModel = mongoose.model<IInventoryAlert>(
  'InventoryAlert',
  InventoryAlertSchema
);

export default InventoryAlertModel;
