import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface IPortfolioSnapshot extends Document {
  user: Schema.Types.ObjectId;
  date: string; // YYYY-MM-DD
  totalValue: number; // cash + holdings value
  investedValue: number;
  cashBalance: number;
  profitLoss: number;
  createdAt: Date;
  updatedAt: Date;
}

const PortfolioSnapshotSchema = new Schema<IPortfolioSnapshot>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    totalValue: { type: Number, required: true },
    investedValue: { type: Number, required: true },
    cashBalance: { type: Number, required: true },
    profitLoss: { type: Number, required: true },
  },
  { timestamps: true }
);

// One snapshot per user per day
PortfolioSnapshotSchema.index({ user: 1, date: 1 }, { unique: true });

export const PortfolioSnapshot: Model<IPortfolioSnapshot> =
  (models?.PortfolioSnapshot as Model<IPortfolioSnapshot>) ||
  model<IPortfolioSnapshot>('PortfolioSnapshot', PortfolioSnapshotSchema);
