'use server';

import { connectToDatabase } from '@/database/mongoose';
import { User } from '@/database/models/user.model';
import { Portfolio } from '@/database/models/portfolio.model';
import { Transaction } from '@/database/models/transaction.model';
import mongoose from 'mongoose';

interface TradeParams {
  userId: string;
  symbol: string;
  quantity: number;
  price: number;
  type: 'BUY' | 'SELL';
}

export async function executeTrade({ userId, symbol, quantity, price, type }: TradeParams) {
  await connectToDatabase();

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const totalAmount = quantity * price;

    const user = await User.findById(userId).session(session);
    if (!user) throw new Error('User not found');

    if (type === 'BUY') {
      // ── BUY ────────────────────────────────────────────────
      if (user.virtualBalance < totalAmount) {
        throw new Error('Insufficient funds');
      }

      // 1. Deduct balance
      user.virtualBalance -= totalAmount;
      await user.save({ session });

      // 2. Update or create portfolio position
      const portfolio = await Portfolio.findOne({ user: userId, symbol }).session(session);

      if (portfolio) {
        const newTotalQty = portfolio.quantity + quantity;
        const newAvgPrice =
          (portfolio.quantity * portfolio.averageBuyPrice + totalAmount) / newTotalQty;

        portfolio.quantity = newTotalQty;
        portfolio.averageBuyPrice = newAvgPrice;
        await portfolio.save({ session });
      } else {
        await Portfolio.create(
          [{ user: userId, symbol, quantity, averageBuyPrice: price }],
          { session }
        );
      }
    } else if (type === 'SELL') {
      // ── SELL ───────────────────────────────────────────────
      const portfolio = await Portfolio.findOne({ user: userId, symbol }).session(session);

      if (!portfolio || portfolio.quantity < quantity) {
        throw new Error('Insufficient shares to sell');
      }

      // 1. Credit balance
      user.virtualBalance += totalAmount;
      await user.save({ session });

      // 2. Update or remove portfolio position
      const remainingQty = portfolio.quantity - quantity;

      if (remainingQty === 0) {
        await Portfolio.deleteOne({ _id: portfolio._id }).session(session);
      } else {
        portfolio.quantity = remainingQty;
        // averageBuyPrice stays the same on sell
        await portfolio.save({ session });
      }
    } else {
      throw new Error('Invalid trade type. Must be BUY or SELL.');
    }

    // 3. Log the transaction
    await Transaction.create(
      [{ user: userId, symbol, type, quantity, price, totalAmount }],
      { session }
    );

    await session.commitTransaction();
    return { success: true };
  } catch (error) {
    await session.abortTransaction();
    console.error('Trade error:', error);
    throw new Error(error instanceof Error ? error.message : 'Trade failed');
  } finally {
    session.endSession();
  }
}
