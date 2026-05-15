import mongoose, { Document, Schema } from 'mongoose';

export interface IReturn extends Document {
  order: mongoose.Schema.Types.ObjectId;
  user: mongoose.Schema.Types.ObjectId;
  reason: 'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind' | 'other';
  description: string;
  photos: string[];
  status: 'requested' | 'approved' | 'rejected' | 'in_transit' | 'received' | 'completed';
  refundAmount: number;
  refundStatus?: 'pending' | 'processed' | 'failed';
  returnShippingLabel?: string;
  approvedBy?: mongoose.Schema.Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  receivedAt?: Date;
  completedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ReturnSchema: Schema = new Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      enum: ['defective', 'wrong_item', 'not_as_described', 'changed_mind', 'other'],
      required: true,
    },
    description: {
      type: String,
      required: true,
      minlength: 10,
      maxlength: 1000,
    },
    photos: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'in_transit', 'received', 'completed'],
      default: 'requested',
    },
    refundAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    refundStatus: {
      type: String,
      enum: ['pending', 'processed', 'failed'],
      default: 'pending',
    },
    returnShippingLabel: {
      type: String,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    approvedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
    },
    receivedAt: {
      type: Date,
    },
    completedAt: {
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

// Indexes for quick lookups
ReturnSchema.index({ order: 1 });
ReturnSchema.index({ user: 1, createdAt: -1 });
ReturnSchema.index({ status: 1, createdAt: -1 });
ReturnSchema.index({ refundStatus: 1 });

const ReturnModel = mongoose.model<IReturn>('Return', ReturnSchema);

export default ReturnModel;
