import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Repeat,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { CATEGORY_META, Transaction, UserProfile, formatMoney } from '../../types/finance';
import {
  computeMonthlyAnalytics,
  exportMonthlyReportCsv,
  formatMonthLabel,
  getCurrentMonthKey,
  getDaysInMonth,
  shiftMonthKey,
} from '../../utils/financeEngine';
import { CategoryDonutChart, DailySpendBarChart, SixMonthTrendChart } from '../Charts';
import { CategoryIcon } from '../CategoryIcon';

export const ReportsView: React.FC<{
  profile: UserProfile;
  transactions: Transaction[];
}> = ({ profile, transactions }) => {
  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());

  const analytics = useMemo(
    () => computeMonthlyAnalytics(transactions, monthKey),
    [transactions, monthKey],
  );

  const dailyAllowance =
    profile.monthlyBudgetLimit > 0
      ? profile.monthlyBudgetLimit / getDaysInMonth(monthKey)
      : 0;

  const handleExportCsv = () => {
    const csv = exportMonthlyReportCsv(transactions, monthKey, profile.currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my_expense_report_${monthKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Month Navigator & Export Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
            aria-label="Previous month"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 min-w-[148px] text-center">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
            aria-label="Next month"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Download className="w-4 h-4" />
          Export Report CSV
        </button>
      </div>

      {/* 4-KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Spent</p>
          <p className="text-xl sm:text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {formatMoney(analytics.totalExpense, profile.currency)}
          </p>
          {analytics.momDeltaPct !== null ? (
            <p
              className={`text-xs font-medium inline-flex items-center gap-1 mt-1 ${
                analytics.momDeltaPct <= 0
                  ? 'text-teal-700 dark:text-teal-300'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {analytics.momDeltaPct <= 0 ? (
                <TrendingDown className="w-3.5 h-3.5" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5" />
              )}
              <span className="font-mono-num">
                {analytics.momDeltaPct > 0 ? '+' : ''}
                {analytics.momDeltaPct.toFixed(1)}% vs prior mo
              </span>
            </p>
          ) : (
            <p className="text-xs text-slate-400 mt-1">No prior month baseline</p>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Income Logged</p>
          <p className="text-xl sm:text-2xl font-display font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {formatMoney(analytics.totalIncome, profile.currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Deposits & refunds
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Cash Flow</p>
          <p
            className={`text-xl sm:text-2xl font-display font-bold tabular-nums mt-1 ${
              analytics.netCashFlow >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {analytics.netCashFlow >= 0 ? '+' : ''}
            {formatMoney(analytics.netCashFlow, profile.currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Income minus spending
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Avg Daily Spend</p>
          <p className="text-xl sm:text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {formatMoney(analytics.avgDailySpend, profile.currency)}
          </p>
          <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400 mt-1">
            Target: {formatMoney(dailyAllowance, profile.currency)}/day
          </p>
        </div>
      </div>

      {/* Category Breakdown & Daily Pattern */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Spending by Category
          </h3>
          <CategoryDonutChart
            slices={analytics.categoryTotals}
            total={analytics.totalExpense}
            currency={profile.currency}
          />
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Daily Spending Pattern
          </h3>
          <DailySpendBarChart
            series={analytics.dailySeries}
            dailyAllowance={dailyAllowance}
            currency={profile.currency}
          />
        </section>
      </div>

      {/* 6-Month Trajectory & Top Merchants */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6">
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 mb-2">
            6-Month Income vs Spending
          </h3>
          <SixMonthTrendChart
            trend={analytics.sixMonthTrend}
            currency={profile.currency}
          />
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Top Merchants
            </h3>
            {analytics.topMerchants.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No merchant activity in this month.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.topMerchants.map((m) => (
                  <div
                    key={m.merchant}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon category={m.category} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {m.merchant}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {CATEGORY_META[m.category]?.label} · {m.count} visit{m.count === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100 shrink-0">
                      {formatMoney(m.amount, profile.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Repeat className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Recurring Bills & Subscriptions
              </h4>
              <span className="text-xs font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                {formatMoney(
                  analytics.recurringExpenses.reduce((s, r) => s + r.amount, 0),
                  profile.currency,
                )}
                /mo
              </span>
            </div>
            {analytics.recurringExpenses.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mark recurring subscriptions when adding or editing transactions to track fixed monthly commitments.
              </p>
            ) : (
              <div className="space-y-1.5">
                {analytics.recurringExpenses.slice(0, 5).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs py-1"
                  >
                    <span className="text-slate-700 dark:text-slate-300 truncate pr-2">
                      {r.merchant}
                    </span>
                    <span className="font-mono-num font-medium text-slate-900 dark:text-slate-100 shrink-0">
                      {formatMoney(r.amount, profile.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
