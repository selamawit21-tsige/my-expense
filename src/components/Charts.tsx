import React, { useState } from 'react';
import { CurrencyCode, formatMoney } from '../types/finance';

export const BudgetRingGauge: React.FC<{
  spent: number;
  limit: number;
  currency: CurrencyCode;
}> = ({ spent, limit, currency }) => {
  const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
  const rawPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const radius = 50;
  const stroke = 10;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const strokeColor =
    rawPct >= 100 ? '#DC2626' : rawPct >= 80 ? '#D97706' : '#0D9488';

  return (
    <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-2xl font-display font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
          {rawPct}%
        </span>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          of {formatMoney(limit, currency, true)}
        </span>
      </div>
    </div>
  );
};

export interface DonutSlice {
  category: string;
  label: string;
  color: string;
  amount: number;
  pct: number;
  txCount: number;
}

export const CategoryDonutChart: React.FC<{
  slices: DonutSlice[];
  total: number;
  currency: CurrencyCode;
}> = ({ slices, total, currency }) => {
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const activeSlice = slices.find((s) => s.category === activeCat) || slices[0] || null;

  const size = 196;
  const center = size / 2;
  const radius = 72;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  if (slices.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        No expenses recorded for this month yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-48 h-48 shrink-0 flex items-center justify-center">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90" role="img" aria-label="Spending breakdown by category">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-100 dark:text-slate-800"
          />
          {slices.map((slice) => {
            const sliceLength = Math.max(0, (slice.pct / 100) * circumference - 2);
            const offset = cumulativeOffset;
            cumulativeOffset += (slice.pct / 100) * circumference;
            const isSelected = activeSlice?.category === slice.category;

            return (
              <circle
                key={slice.category}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${sliceLength} ${circumference}`}
                strokeDashoffset={-offset}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setActiveCat(slice.category)}
                onClick={() => setActiveCat(slice.category)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
          {activeSlice ? (
            <>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
                {activeSlice.label}
              </span>
              <span className="text-lg font-display font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {formatMoney(activeSlice.amount, currency)}
              </span>
              <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {activeSlice.pct.toFixed(1)}% · {activeSlice.txCount} tx
              </span>
            </>
          ) : (
            <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(total, currency)}
            </span>
          )}
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {slices.map((slice) => {
          const isSelected = activeSlice?.category === slice.category;
          return (
            <button
              key={slice.category}
              type="button"
              onClick={() => setActiveCat(slice.category)}
              onMouseEnter={() => setActiveCat(slice.category)}
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                isSelected
                  ? 'bg-slate-100 dark:bg-slate-800/90'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                  {slice.label}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  {slice.pct.toFixed(0)}%
                </span>
                <span className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100">
                  {formatMoney(slice.amount, currency)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const DailySpendBarChart: React.FC<{
  series: Array<{ day: number; date: string; amount: number }>;
  dailyAllowance: number;
  currency: CurrencyCode;
}> = ({ series, dailyAllowance, currency }) => {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const maxVal = Math.max(
    dailyAllowance * 1.4,
    ...series.map((d) => d.amount),
    20,
  );
  const selectedItem =
    series.find((d) => d.day === selectedDay) ||
    [...series].sort((a, b) => b.amount - a.amount)[0];

  const paceTopPct = Math.min(92, Math.max(8, 100 - (dailyAllowance / maxVal) * 100));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {selectedItem ? (
            <span>
              Day {selectedItem.day} ({selectedItem.date}) ·{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100 font-mono-num">
                {formatMoney(selectedItem.amount, currency)}
              </strong>
            </span>
          ) : (
            <span>Tap any day bar to inspect daily total</span>
          )}
        </div>
        {dailyAllowance > 0 && (
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            Daily target: {formatMoney(dailyAllowance, currency)}
          </div>
        )}
      </div>

      <div className="relative h-40 pt-3 pb-6">
        {dailyAllowance > 0 && (
          <div
            className="absolute left-0 right-0 border-t border-dashed border-amber-500/70 pointer-events-none z-10"
            style={{ top: `${paceTopPct}%` }}
            aria-hidden="true"
          />
        )}
        <div className="h-full flex items-end gap-[3px] sm:gap-1">
          {series.map((item) => {
            const heightPct = item.amount > 0 ? Math.max(4, (item.amount / maxVal) * 100) : 2;
            const isOverPace = dailyAllowance > 0 && item.amount > dailyAllowance * 1.5;
            const isSelected = selectedItem?.day === item.day;

            return (
              <button
                key={item.day}
                type="button"
                onClick={() => setSelectedDay(item.day)}
                onMouseEnter={() => setSelectedDay(item.day)}
                aria-label={`Day ${item.day}: ${formatMoney(item.amount, currency)}`}
                className="flex-1 h-full flex flex-col justify-end items-center group focus:outline-none"
              >
                <div
                  className={`w-full rounded-t-sm transition-all duration-150 ${
                    item.amount === 0
                      ? 'bg-slate-100 dark:bg-slate-800/80'
                      : isOverPace
                        ? 'bg-amber-500 dark:bg-amber-400'
                        : 'bg-teal-600 dark:bg-teal-500'
                  } ${isSelected ? 'ring-2 ring-slate-900 dark:ring-white opacity-100' : 'opacity-85 group-hover:opacity-100'}`}
                  style={{ height: `${heightPct}%` }}
                />
              </button>
            );
          })}
        </div>

        <div className="flex justify-between text-[11px] font-mono-num text-slate-400 dark:text-slate-500 mt-2">
          <span>1</span>
          <span>8</span>
          <span>15</span>
          <span>22</span>
          <span>{series.length}</span>
        </div>
      </div>
    </div>
  );
};

export const SixMonthTrendChart: React.FC<{
  trend: Array<{ monthKey: string; shortLabel: string; expense: number; income: number }>;
  currency: CurrencyCode;
}> = ({ trend, currency }) => {
  const maxVal = Math.max(
    ...trend.map((m) => Math.max(m.expense, m.income)),
    100,
  );

  return (
    <div>
      <div className="flex items-center justify-end gap-4 mb-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
          Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-900 dark:bg-teal-400" aria-hidden="true" />
          Spending
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-4 h-44 items-end pt-4">
        {trend.map((m) => {
          const incH = m.income > 0 ? Math.max(4, (m.income / maxVal) * 100) : 2;
          const expH = m.expense > 0 ? Math.max(4, (m.expense / maxVal) * 100) : 2;
          return (
            <div key={m.monthKey} className="h-full flex flex-col justify-end items-center gap-1.5">
              <div className="w-full flex-1 flex items-end justify-center gap-1 px-0.5">
                <div
                  title={`Income: ${formatMoney(m.income, currency)}`}
                  className="w-2.5 sm:w-3.5 rounded-t bg-emerald-500/85 dark:bg-emerald-500/75 transition-all"
                  style={{ height: `${incH}%` }}
                />
                <div
                  title={`Spending: ${formatMoney(m.expense, currency)}`}
                  className="w-2.5 sm:w-3.5 rounded-t bg-slate-900 dark:bg-teal-400 transition-all"
                  style={{ height: `${expH}%` }}
                />
              </div>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {m.shortLabel}
              </span>
              <span className="text-[10px] font-mono-num text-slate-400 dark:text-slate-500 truncate max-w-full">
                {m.expense > 0 ? formatMoney(m.expense, currency, true) : '—'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
