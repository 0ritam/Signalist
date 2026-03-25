'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

interface SnapshotPoint {
  date: string;
  totalValue: number;
  investedValue: number;
  cashBalance: number;
  profitLoss: number;
}

function formatCurrency(value: number) {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; dataKey: string }>; label?: string }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-lg text-sm">
      <p className="text-muted-foreground mb-1">{label ? formatDate(label) : ''}</p>
      {payload.map((p) => {
        const labels: Record<string, string> = {
          totalValue: 'Net Worth',
          profitLoss: 'P&L',
        };
        const color = p.dataKey === 'profitLoss' ? (p.value >= 0 ? '#22c55e' : '#ef4444') : '#3b82f6';
        return (
          <p key={p.dataKey} style={{ color }} className="font-medium">
            {labels[p.dataKey] || p.dataKey}: {formatCurrency(p.value)}
          </p>
        );
      })}
    </div>
  );
}

export default function PerformanceChart({ history }: { history: SnapshotPoint[] }) {
  if (history.length < 2) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
        <p>Performance chart will appear after 2+ days of trading activity.</p>
        <p className="text-xs mt-1">A snapshot is recorded each time you visit this page.</p>
      </div>
    );
  }

  const latestPnL = history[history.length - 1]?.profitLoss ?? 0;
  const pnlColor = latestPnL >= 0 ? '#22c55e' : '#ef4444';
  const pnlGradientId = 'pnlGradient';
  const valueGradientId = 'valueGradient';

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={history} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={valueGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={pnlGradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={pnlColor} stopOpacity={0.3} />
              <stop offset="95%" stopColor={pnlColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDate}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            axisLine={{ stroke: 'hsl(var(--border))' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => formatCurrency(v)}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={80}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="totalValue"
            stroke="#3b82f6"
            strokeWidth={2}
            fill={`url(#${valueGradientId})`}
            dot={false}
            name="Net Worth"
          />
          <Area
            type="monotone"
            dataKey="profitLoss"
            stroke={pnlColor}
            strokeWidth={2}
            fill={`url(#${pnlGradientId})`}
            dot={false}
            name="P&L"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
