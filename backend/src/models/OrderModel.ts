
import mongoose, { Document, Schema } from 'mongoose';
const OrderItemSchema: Schema = new Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'Product',
    },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
    price: { type: Number, required: true },
    image: { type: String, required: true },
    variationId: {
        type: mongoose.Schema.Types.ObjectId,
        required: false
    }
}, { _id: false }); 

export interface IOrder extends Document {
    user: mongoose.Schema.Types.ObjectId;

    items: {
        product: mongoose.Schema.Types.ObjectId;
        name: string;
        quantity: number;
        price: number;
        image: string;
        variationId?: mongoose.Schema.Types.ObjectId;
    }[];

    shippingAddress: {
        street: string;
        city: string;
        postalCode: string;
        country: string;
    };

    total: number;
    status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
    paymentMethod: 'cod' | 'paymee';
    paymentStatus: 'pending' | 'collected';
    paymeeToken?: string;
    paymeePaymentUrl?: string;
    paymentResult?: {
        id?: string;
        status: 'SUCCESS' | 'FAILED';
    };
    isPaid: boolean;
    paidAt?: Date;
    trackingNumber?: string;
    notes?: string;
    couponCode?: string;
    discountApplied?: number;
    idempotencyKey?: string;
    invoiceNumber?: string;
    invoiceGeneratedAt?: Date;
    smsNotificationsSent?: {
        confirmed?: boolean;
        shipped?: boolean;
        delivered?: boolean;
    };
    customerPhone?: string;
    createdAt: Date;
    updatedAt: Date;
}

const OrderSchema: Schema = new Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User',
    },
    items: [OrderItemSchema],
    shippingAddress: {
        street: { type: String, required: true },
        city: { type: String, required: true },
        postalCode: { type: String, required: true },
        country: { type: String, required: true },
    },
    total: {
        type: Number,
        required: true,
        default: 0.0,
    },
    status: {
        type: String,
        required: true,
        enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
        default: 'pending',
    },
    paymentMethod: {
        type: String,
        enum: ['cod', 'paymee'],
        default: 'cod'
    },
    paymeeToken: { type: String, index: true, sparse: true },
    paymeePaymentUrl: { type: String },
    paymentResult: {
        id: { type: String },
        status: { type: String, enum: ['SUCCESS', 'FAILED'] },
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'collected'],
        default: 'pending'
    },
    trackingNumber: { type: String },
    notes: { type: String },
    isPaid: { type: Boolean, required: true, default: false },
    paidAt: { type: Date },
    couponCode: { type: String },
    discountApplied: { type: Number, default: 0 },
    idempotencyKey: {
        type: String,
        unique: true,
        sparse: true
    },
    invoiceNumber: { type: String },
    invoiceGeneratedAt: { type: Date },
    smsNotificationsSent: {
        confirmed: { type: Boolean, default: false },
        shipped: { type: Boolean, default: false },
        delivered: { type: Boolean, default: false }
    },
    customerPhone: { type: String }
}, {
    timestamps: true
});

// Index pour idempotence
OrderSchema.index({ idempotencyKey: 1, user: 1 }, { unique: true, sparse: true });

const OrderModel = mongoose.model<IOrder>('Order', OrderSchema);

export default OrderModel;
