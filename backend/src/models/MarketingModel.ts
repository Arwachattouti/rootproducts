import mongoose, { Document, Schema } from 'mongoose';

export interface IMarketingData extends Document {
    date: Date;
    spend: number;
    cpm: number;
    ctr: number;
    cpc: number;
    cr: number;
    clicks: number;
    impressions: number;
    orders: number;
    revenue: number;
    roas: number;
    cpa: number;
}

const MarketingSchema: Schema = new Schema({
    date: { type: Date, required: true, unique: true },
    spend: { type: Number, default: 0 },
    cpm: { type: Number, default: 0 },
    ctr: { type: Number, default: 0 },
    cpc: { type: Number, default: 0 },
    cr: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    impressions: { type: Number, default: 0 },
    orders: { type: Number, default: 0 },
    revenue: { type: Number, default: 0 },
    roas: { type: Number, default: 0 },
    cpa: { type: Number, default: 0 }
}, {
    timestamps: true
});

const MarketingModel = mongoose.model<IMarketingData>('Marketing', MarketingSchema);

export default MarketingModel;
