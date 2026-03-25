import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface IPortfolio extends Document {
  user: Schema.Types.ObjectId;
  symbol: string;
  quantity: number;
  averageBuyPrice: number;
  createdAt: Date;
  updatedAt: Date;
}

const PortfolioSchema = new Schema<IPortfolio>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    quantity: { type: Number, required: true },
    averageBuyPrice: { type: Number, required: true },
  },
  { timestamps: true }
);

// Ensure a user only has one portfolio document per stock symbol
PortfolioSchema.index({ user: 1, symbol: 1 }, { unique: true });

export const Portfolio: Model<IPortfolio> =
  (models?.Portfolio as Model<IPortfolio>) || model<IPortfolio>('Portfolio', PortfolioSchema);
