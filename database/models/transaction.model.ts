import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface ITransaction extends Document {
  user: Schema.Types.ObjectId;
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    type: { type: String, enum: ['BUY', 'SELL'], required: true },
    quantity: { type: Number, required: true },
    price: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
  },
  { timestamps: true }
);

// Index for querying a user's transaction history
TransactionSchema.index({ user: 1, createdAt: -1 });

export const Transaction: Model<ITransaction> =
  (models?.Transaction as Model<ITransaction>) || model<ITransaction>('Transaction', TransactionSchema);
