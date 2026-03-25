'use server';

import { connectToDatabase } from '@/database/mongoose';
import { Portfolio } from '@/database/models/portfolio.model';
import { Transaction } from '@/database/models/transaction.model';
import { User } from '@/database/models/user.model';
import { PortfolioSnapshot } from '@/database/models/portfolio-snapshot.model';
import { fetchJSON } from '@/lib/actions/finnhub.actions';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const FINNHUB_API_KEY = process.env.NEXT_PUBLIC_FINNHUB_API_KEY ?? '';

interface PortfolioHolding {
  symbol: string;
  quantity: number;
  averageBuyPrice: number;
  currentPrice: number;
  totalInvested: number;
  currentValue: number;
  profitLoss: number;
  profitLossPercent: number;
}

interface PortfolioSummary {
  virtualBalance: number;
  totalInvested: number;
  totalCurrentValue: number;
  totalProfitLoss: number;
  totalProfitLossPercent: number;
  holdings: PortfolioHolding[];
}

interface TransactionRecord {
  symbol: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  totalAmount: number;
  createdAt: string;
}

async function getCurrentPrice(symbol: string): Promise<number> {
  try {
    const token = process.env.FINNHUB_API_KEY ?? FINNHUB_API_KEY;
    const url = `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${token}`;
    const data = await fetchJSON<{ c?: number }>(url, 60);
    return data?.c ?? 0;
  } catch {
    return 0;
  }
}

export async function getPortfolio(userId: string): Promise<PortfolioSummary> {
  await connectToDatabase();

  const user = await User.findById(userId).lean();
  if (!user) throw new Error('User not found');

  const positions = await Portfolio.find({ user: userId }).lean();

  // Fetch current prices for all holdings in parallel
  const holdings: PortfolioHolding[] = await Promise.all(
    positions.map(async (pos) => {
      const currentPrice = await getCurrentPrice(pos.symbol);
      const totalInvested = pos.quantity * pos.averageBuyPrice;
      const currentValue = pos.quantity * currentPrice;
      const profitLoss = currentValue - totalInvested;
      const profitLossPercent = totalInvested > 0 ? (profitLoss / totalInvested) * 100 : 0;

      return {
        symbol: pos.symbol,
        quantity: pos.quantity,
        averageBuyPrice: pos.averageBuyPrice,
        currentPrice,
        totalInvested,
        currentValue,
        profitLoss,
        profitLossPercent,
      };
    })
  );

  const totalInvested = holdings.reduce((sum, h) => sum + h.totalInvested, 0);
  const totalCurrentValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
  const totalProfitLoss = totalCurrentValue - totalInvested;
  const totalProfitLossPercent = totalInvested > 0 ? (totalProfitLoss / totalInvested) * 100 : 0;

  return {
    virtualBalance: user.virtualBalance ?? 100000,
    totalInvested,
    totalCurrentValue,
    totalProfitLoss,
    totalProfitLossPercent,
    holdings,
  };
}

export async function getTransactionHistory(
  userId: string,
  options?: { page?: number; limit?: number; symbol?: string; type?: 'BUY' | 'SELL' }
): Promise<{ transactions: TransactionRecord[]; total: number; page: number; totalPages: number }> {
  await connectToDatabase();

  const page = options?.page ?? 1;
  const limit = options?.limit ?? 20;
  const skip = (page - 1) * limit;

  // Build filter
  const filter: Record<string, unknown> = { user: userId };
  if (options?.symbol) filter.symbol = options.symbol.toUpperCase();
  if (options?.type) filter.type = options.type;

  const [transactions, total] = await Promise.all([
    Transaction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);

  return {
    transactions: transactions.map((t) => ({
      symbol: t.symbol,
      type: t.type,
      quantity: t.quantity,
      price: t.price,
      totalAmount: t.totalAmount,
      createdAt: t.createdAt.toISOString(),
    })),
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

// ─── P&L Snapshot ────────────────────────────────────────────

export interface SnapshotPoint {
  date: string;
  totalValue: number;
  investedValue: number;
  cashBalance: number;
  profitLoss: number;
}

/** Save today's portfolio snapshot (called on page load) */
export async function savePortfolioSnapshot(userId: string): Promise<void> {
  await connectToDatabase();

  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  // Check if we already have today's snapshot
  const existing = await PortfolioSnapshot.findOne({ user: userId, date: today });
  if (existing) {
    // Update the existing snapshot with latest values
    const data = await computeSnapshotData(userId);
    existing.totalValue = data.totalValue;
    existing.investedValue = data.investedValue;
    existing.cashBalance = data.cashBalance;
    existing.profitLoss = data.profitLoss;
    await existing.save();
    return;
  }

  const data = await computeSnapshotData(userId);
  await PortfolioSnapshot.create({
    user: userId,
    date: today,
    ...data,
  });
}

async function computeSnapshotData(userId: string) {
  const user = await User.findById(userId).lean();
  if (!user) return { totalValue: 100000, investedValue: 0, cashBalance: 100000, profitLoss: 0 };

  const positions = await Portfolio.find({ user: userId }).lean();

  let currentValue = 0;
  let investedValue = 0;

  await Promise.all(
    positions.map(async (pos) => {
      const price = await getCurrentPrice(pos.symbol);
      currentValue += pos.quantity * price;
      investedValue += pos.quantity * pos.averageBuyPrice;
    })
  );

  const cashBalance = user.virtualBalance ?? 100000;
  const totalValue = cashBalance + currentValue;
  const profitLoss = totalValue - 100000; // vs initial $100k

  return { totalValue, investedValue, cashBalance, profitLoss };
}

/** Get P&L history for chart */
export async function getPortfolioHistory(userId: string, days: number = 30): Promise<SnapshotPoint[]> {
  await connectToDatabase();

  const snapshots = await PortfolioSnapshot.find({ user: userId })
    .sort({ date: 1 })
    .limit(days)
    .lean();

  return snapshots.map((s) => ({
    date: s.date,
    totalValue: s.totalValue,
    investedValue: s.investedValue,
    cashBalance: s.cashBalance,
    profitLoss: s.profitLoss,
  }));
}

/** Get unique symbols from user's transaction history (for filter dropdown) */
export async function getTransactionSymbols(userId: string): Promise<string[]> {
  await connectToDatabase();
  const symbols = await Transaction.distinct('symbol', { user: userId });
  return symbols.sort();
}

export async function resetAccount(userId: string): Promise<{ success: true }> {
  await connectToDatabase();

  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');

  // Reset balance to default
  user.virtualBalance = 100000;
  await user.save();

  // Delete all holdings, transactions, and snapshots
  await Portfolio.deleteMany({ user: userId });
  await Transaction.deleteMany({ user: userId });
  await PortfolioSnapshot.deleteMany({ user: userId });

  return { success: true };
}
