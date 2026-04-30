import mongoose, { Document, Schema } from 'mongoose';

export interface IVisit extends Document {
    visitorId: string;
    user?: mongoose.Types.ObjectId;
    path: string;
    timestamp: Date;
}

const VisitSchema: Schema = new Schema({
    visitorId: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    path: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
}, {
    timestamps: false
});

// Index pour accélérer les calculs de stats par date et par visiteur unique
VisitSchema.index({ timestamp: 1 });
VisitSchema.index({ visitorId: 1, timestamp: 1 });

const VisitModel = mongoose.model<IVisit>('Visit', VisitSchema);

export default VisitModel;
