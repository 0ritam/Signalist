'use client';

import React, { useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { executeTrade } from '@/lib/actions/trade.actions';

interface TradeModalProps {
  userId: string;
  symbol: string;
}

const TradeModal = ({ userId, symbol }: TradeModalProps) => {
  const [open, setOpen] = useState(false);
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const totalAmount = (Number(quantity) || 0) * (Number(price) || 0);

  const resetForm = useCallback(() => {
    setQuantity('');
    setPrice('');
    setMessage(null);
  }, []);

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) resetForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const qty = Number(quantity);
    const prc = Number(price);

    if (!qty || qty <= 0) {
      setMessage({ type: 'error', text: 'Please enter a valid quantity.' });
      return;
    }
    if (!prc || prc <= 0) {
      setMessage({ type: 'error', text: 'Please enter a valid price.' });
      return;
    }

    setLoading(true);

    try {
      await executeTrade({
        userId,
        symbol: symbol.toUpperCase(),
        quantity: qty,
        price: prc,
        type: tradeType,
      });

      setMessage({
        type: 'success',
        text: `Successfully ${tradeType === 'BUY' ? 'bought' : 'sold'} ${qty} share${qty > 1 ? 's' : ''} of ${symbol.toUpperCase()} at $${prc.toFixed(2)}.`,
      });
      setQuantity('');
      setPrice('');
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Trade failed. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="default" size="lg" className="font-semibold">
          Trade {symbol.toUpperCase()}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Paper Trade — {symbol.toUpperCase()}</DialogTitle>
          <DialogDescription>
            Execute a simulated trade using your virtual balance.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Trade type toggle */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant={tradeType === 'BUY' ? 'default' : 'outline'}
              className={`flex-1 ${tradeType === 'BUY' ? 'bg-green-600 hover:bg-green-700 text-white' : ''}`}
              onClick={() => setTradeType('BUY')}
            >
              Buy
            </Button>
            <Button
              type="button"
              variant={tradeType === 'SELL' ? 'default' : 'outline'}
              className={`flex-1 ${tradeType === 'SELL' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}`}
              onClick={() => setTradeType('SELL')}
            >
              Sell
            </Button>
          </div>

          {/* Quantity */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quantity">Quantity (shares)</Label>
            <Input
              id="quantity"
              type="number"
              min="1"
              step="1"
              placeholder="e.g. 10"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </div>

          {/* Price */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="price">Price per share ($)</Label>
            <Input
              id="price"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="e.g. 150.00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>

          {/* Estimated total */}
          <div className="flex items-center justify-between rounded-md border px-4 py-3 text-sm">
            <span className="text-muted-foreground">Estimated Total</span>
            <span className="font-semibold">${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>

          {/* Feedback message */}
          {message && (
            <p
              className={`text-sm rounded-md px-3 py-2 ${
                message.type === 'success'
                  ? 'bg-green-500/10 text-green-500'
                  : 'bg-red-500/10 text-red-500'
              }`}
            >
              {message.text}
            </p>
          )}

          <DialogFooter>
            <Button type="submit" disabled={loading} className="w-full">
              {loading
                ? 'Processing...'
                : `${tradeType === 'BUY' ? 'Buy' : 'Sell'} ${symbol.toUpperCase()}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default TradeModal;
