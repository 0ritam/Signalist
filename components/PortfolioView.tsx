'use client';

import React, { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { executeTrade } from '@/lib/actions/trade.actions';
import { resetAccount, getTransactionHistory, getTransactionSymbols } from '@/lib/actions/portfolio.actions';
import PerformanceChart from '@/components/PerformanceChart';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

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

interface SnapshotPoint {
  date: string;
  totalValue: number;
  investedValue: number;
  cashBalance: number;
  profitLoss: number;
}

function formatCurrency(value: number) {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function formatPercent(value: number) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

function PnLCell({ value, percent }: { value: number; percent?: number }) {
  const color = value > 0 ? 'text-green-500' : value < 0 ? 'text-red-500' : 'text-gray-400';
  return (
    <span className={color}>
      {formatCurrency(value)}
      {percent !== undefined && (
        <span className="ml-1 text-xs">({formatPercent(percent)})</span>
      )}
    </span>
  );
}

// ─── Summary Cards ───────────────────────────────────────────
function SummaryCards({ portfolio }: { portfolio: PortfolioSummary }) {
  const netWorth = portfolio.virtualBalance + portfolio.totalCurrentValue;

  const cards = [
    { label: 'Cash Balance', value: formatCurrency(portfolio.virtualBalance), color: '' },
    { label: 'Invested Value', value: formatCurrency(portfolio.totalInvested), color: '' },
    { label: 'Current Value', value: formatCurrency(portfolio.totalCurrentValue), color: '' },
    {
      label: 'Total P&L',
      value: formatCurrency(portfolio.totalProfitLoss),
      sub: formatPercent(portfolio.totalProfitLossPercent),
      color: portfolio.totalProfitLoss >= 0 ? 'text-green-500' : 'text-red-500',
    },
    { label: 'Net Worth', value: formatCurrency(netWorth), color: 'text-blue-400' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground mb-1">{c.label}</p>
          <p className={`text-lg font-semibold ${c.color}`}>{c.value}</p>
          {c.sub && <p className={`text-xs ${c.color}`}>{c.sub}</p>}
        </div>
      ))}
    </div>
  );
}

// ─── Quick Trade Dialog ──────────────────────────────────────
function QuickTradeDialog({
  userId,
  holding,
  open,
  onOpenChange,
  onTradeComplete,
}: {
  userId: string;
  holding: PortfolioHolding;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTradeComplete: () => void;
}) {
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState(holding.currentPrice.toFixed(2));
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const totalAmount = (Number(quantity) || 0) * (Number(price) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const qty = Number(quantity);
    const prc = Number(price);
    if (!qty || qty <= 0) { setMessage({ type: 'error', text: 'Enter a valid quantity.' }); return; }
    if (!prc || prc <= 0) { setMessage({ type: 'error', text: 'Enter a valid price.' }); return; }

    setLoading(true);
    try {
      await executeTrade({ userId, symbol: holding.symbol, quantity: qty, price: prc, type: tradeType });
      setMessage({ type: 'success', text: `${tradeType === 'BUY' ? 'Bought' : 'Sold'} ${qty} ${holding.symbol} at $${prc.toFixed(2)}` });
      setQuantity('');
      onTradeComplete();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Trade failed.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setQuantity(''); setMessage(null); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Trade — {holding.symbol}</DialogTitle>
          <DialogDescription>Current price: {formatCurrency(holding.currentPrice)} · You hold {holding.quantity} shares</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex gap-2">
            <Button type="button" variant={tradeType === 'BUY' ? 'default' : 'outline'} className={`flex-1 ${tradeType === 'BUY' ? 'bg-green-600 hover:bg-green-700 text-white' : ''}`} onClick={() => setTradeType('BUY')}>Buy More</Button>
            <Button type="button" variant={tradeType === 'SELL' ? 'default' : 'outline'} className={`flex-1 ${tradeType === 'SELL' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}`} onClick={() => setTradeType('SELL')}>Sell</Button>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quick-qty">Quantity</Label>
            <Input id="quick-qty" type="number" min="1" step="1" placeholder="e.g. 5" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quick-price">Price ($)</Label>
            <Input id="quick-price" type="number" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <div className="flex items-center justify-between rounded-md border px-4 py-3 text-sm">
            <span className="text-muted-foreground">Estimated Total</span>
            <span className="font-semibold">{formatCurrency(totalAmount)}</span>
          </div>
          {message && (
            <p className={`text-sm rounded-md px-3 py-2 ${message.type === 'success' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>{message.text}</p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Processing...' : `${tradeType} ${holding.symbol}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Holdings Table ──────────────────────────────────────────
function HoldingsTable({ holdings, userId, onTradeComplete }: { holdings: PortfolioHolding[]; userId: string; onTradeComplete: () => void }) {
  const [tradeHolding, setTradeHolding] = useState<PortfolioHolding | null>(null);

  if (holdings.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
        No holdings yet. Start by buying a stock on any stock detail page.
      </div>
    );
  }

  return (
    <>
      <div className="rounded-lg border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-4 py-3 font-medium">Symbol</th>
              <th className="px-4 py-3 font-medium text-right">Qty</th>
              <th className="px-4 py-3 font-medium text-right">Avg Cost</th>
              <th className="px-4 py-3 font-medium text-right">Current Price</th>
              <th className="px-4 py-3 font-medium text-right">Invested</th>
              <th className="px-4 py-3 font-medium text-right">Current Value</th>
              <th className="px-4 py-3 font-medium text-right">P&L</th>
              <th className="px-4 py-3 font-medium text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((h) => (
              <tr key={h.symbol} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-semibold">
                  <Link href={`/stocks/${h.symbol}`} className="text-blue-400 hover:text-blue-300 hover:underline transition-colors">
                    {h.symbol}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right">{h.quantity}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(h.averageBuyPrice)}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(h.currentPrice)}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(h.totalInvested)}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(h.currentValue)}</td>
                <td className="px-4 py-3 text-right">
                  <PnLCell value={h.profitLoss} percent={h.profitLossPercent} />
                </td>
                <td className="px-4 py-3 text-center">
                  <Button size="sm" variant="outline" onClick={() => setTradeHolding(h)}>
                    Trade
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {tradeHolding && (
        <QuickTradeDialog
          userId={userId}
          holding={tradeHolding}
          open={!!tradeHolding}
          onOpenChange={(open) => { if (!open) setTradeHolding(null); }}
          onTradeComplete={onTradeComplete}
        />
      )}
    </>
  );
}

// ─── Transaction History ─────────────────────────────────────
function TransactionHistory({
  initialTransactions,
  initialTotal,
  initialTotalPages,
  userId,
}: {
  initialTransactions: TransactionRecord[];
  initialTotal: number;
  initialTotalPages: number;
  userId: string;
}) {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);

  // Filters
  const [symbolFilter, setSymbolFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | 'BUY' | 'SELL'>('');
  const [availableSymbols, setAvailableSymbols] = useState<string[]>([]);

  // Load available symbols for the filter dropdown
  useEffect(() => {
    getTransactionSymbols(userId).then(setAvailableSymbols).catch(() => {});
  }, [userId]);

  const fetchTransactions = useCallback(
    async (p: number, sym?: string, t?: '' | 'BUY' | 'SELL') => {
      setLoading(true);
      try {
        const result = await getTransactionHistory(userId, {
          page: p,
          limit: 20,
          symbol: sym || undefined,
          type: (t || undefined) as 'BUY' | 'SELL' | undefined,
        });
        setTransactions(result.transactions);
        setPage(result.page);
        setTotalPages(result.totalPages);
        setTotal(result.total);
      } catch {
        // keep current state
      } finally {
        setLoading(false);
      }
    },
    [userId]
  );

  const handleFilterChange = (sym: string, t: '' | 'BUY' | 'SELL') => {
    setSymbolFilter(sym);
    setTypeFilter(t);
    fetchTransactions(1, sym, t);
  };

  if (total === 0 && !symbolFilter && !typeFilter) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
        No transactions yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={symbolFilter}
          onChange={(e) => handleFilterChange(e.target.value, typeFilter)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">All Symbols</option>
          {availableSymbols.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => handleFilterChange(symbolFilter, e.target.value as '' | 'BUY' | 'SELL')}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">All Types</option>
          <option value="BUY">BUY</option>
          <option value="SELL">SELL</option>
        </select>

        <span className="text-xs text-muted-foreground ml-auto">
          {total} transaction{total !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Table */}
      <div className={`rounded-lg border border-border bg-card overflow-x-auto ${loading ? 'opacity-50' : ''}`}>
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">No transactions match your filters.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Symbol</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium text-right">Qty</th>
                <th className="px-4 py-3 font-medium text-right">Price</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t, i) => (
                <tr key={`${t.symbol}-${t.createdAt}-${i}`} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(t.createdAt).toLocaleDateString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
                    })}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    <Link href={`/stocks/${t.symbol}`} className="text-blue-400 hover:text-blue-300 hover:underline transition-colors">
                      {t.symbol}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.type === 'BUY'
                        ? 'bg-green-500/10 text-green-500'
                        : 'bg-red-500/10 text-red-500'
                    }`}>
                      {t.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">{t.quantity}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(t.price)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(t.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => fetchTransactions(page - 1, symbolFilter, typeFilter)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || loading}
            onClick={() => fetchTransactions(page + 1, symbolFilter, typeFilter)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Main Export ─────────────────────────────────────────────
export default function PortfolioView({
  portfolio,
  transactions,
  transactionTotal,
  transactionTotalPages,
  userId,
  history,
}: {
  portfolio: PortfolioSummary;
  transactions: TransactionRecord[];
  transactionTotal: number;
  transactionTotalPages: number;
  userId: string;
  history: SnapshotPoint[];
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    window.location.reload();
  }, []);

  const handleReset = useCallback(async () => {
    setResetting(true);
    try {
      await resetAccount(userId);
      window.location.reload();
    } catch {
      setResetting(false);
    }
  }, [userId]);

  return (
    <div className="flex flex-col gap-8">
      {/* Action bar */}
      <div className="flex items-center justify-end gap-3">
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`size-4 ${refreshing ? 'animate-spin' : ''}`}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.992 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182M20.016 4.356v4.992" />
          </svg>
          {refreshing ? 'Refreshing...' : 'Refresh Prices'}
        </Button>
        <Button variant="destructive" size="sm" onClick={() => setShowResetConfirm(true)} disabled={resetting}>
          Reset Account
        </Button>
      </div>

      {/* Reset confirmation dialog */}
      <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Paper Trading Account?</DialogTitle>
            <DialogDescription>
              This will reset your virtual balance to $100,000 and delete all holdings and transaction history. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowResetConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReset} disabled={resetting}>
              {resetting ? 'Resetting...' : 'Yes, Reset Everything'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SummaryCards portfolio={portfolio} />

      {/* Performance Chart */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Performance History</h2>
        <PerformanceChart history={history} />
      </div>

      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Holdings</h2>
        <HoldingsTable holdings={portfolio.holdings} userId={userId} onTradeComplete={handleRefresh} />
      </div>

      <div>
        <h2 className="text-lg font-semibold text-foreground mb-3">Transaction History</h2>
        <TransactionHistory
          initialTransactions={transactions}
          initialTotal={transactionTotal}
          initialTotalPages={transactionTotalPages}
          userId={userId}
        />
      </div>
    </div>
  );
}
