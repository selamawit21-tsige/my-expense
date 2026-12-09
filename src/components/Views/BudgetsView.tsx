import React, { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Edit3,
  Plus,
} from 'lucide-react';
import {
  BudgetableCategory,
  CATEGORY_META,
  CategoryBudget,
  formatMoney,
  Transaction,
  UserProfile,
} from '../../types/finance';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  getDaysInMonth,
  getTodayIso,
} from '../../utils/financeEngine';
import { CategoryIcon } from '../CategoryIcon';

export const BudgetsView: React.FC<{
  profile: UserProfile;
  budgets: CategoryBudget[];
  transactions: Transaction[];
  unreadAlertCount: number;
  onEditOverallBudget: () => void;
  onAddCategoryBudget: () => void;
  onEditCategoryBudget: (budget: CategoryBudget) => void;
  onOpenNotifications: () => void;
}> = ({
  profile,
  budgets,
  transactions,
  unreadAlertCount,
  onEditOverallBudget,
  onAddCategoryBudget,
  onEditCategoryBudget,
  onOpenNotifications,
}) => {
  const monthKey = getCurrentMonthKey();
  const todayIso = getTodayIso();
  const daysInMonth = getDaysInMonth(monthKey);
  const elapsedDays = Math.max(1, Number(todayIso.slice(8, 10)));

  const monthExpenses = useMemo(
    () => transactions.filter((t) => t.monthKey === monthKey && t.type === 'expense'),
    [transactions, monthKey],
  );

  const totalSpent = useMemo(
    () => monthExpenses.reduce((s, t) => s + t.amount, 0),
    [monthExpenses],
  );

  const projectedMonthEnd = (totalSpent / elapsedDays) * daysInMonth;
  const overallPct =
    profile.monthlyBudgetLimit > 0
      ? Math.round((totalSpent / profile.monthlyBudgetLimit) * 100)
      : 0;

  const categorySpendMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of monthExpenses) {
      map[tx.category] = (map[tx.category] || 0) + tx.amount;
    }
    return map;
  }, [monthExpenses]);

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.monthKey === monthKey),
    [budgets, monthKey],
  );

  return (
    <div className="space-y-5">
      {/* Overall Monthly Budget Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {formatMonthLabel(monthKey)} · Overall Spending Limit
            </p>
            <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
              <span className="text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(totalSpent, profile.currency)}
              </span>
              <span className="text-sm font-mono-num text-slate-500 dark:text-slate-400">
                of {formatMoney(profile.monthlyBudgetLimit, profile.currency)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onEditOverallBudget}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 self-start transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Adjust Monthly Limit
          </button>
        </div>

        <div className="mt-4">
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                overallPct >= 100
                  ? 'bg-rose-600'
                  : overallPct >= profile.alertThresholdPct
                    ? 'bg-amber-500'
                    : 'bg-teal-600'
              }`}
              style={{ width: `${Math.min(100, overallPct)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-mono-num font-medium">{overallPct}% used</span>
            <span>
              Projected month-end:{' '}
              <strong
                className={`font-mono-num ${
                  projectedMonthEnd > profile.monthlyBudgetLimit
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-teal-700 dark:text-teal-300'
                }`}
              >
                {formatMoney(projectedMonthEnd, profile.currency)}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Smart Notifications Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Smart Notification Rules Active
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Alert at {profile.alertThresholdPct}% monthly cap ·{' '}
              {profile.dailyPaceAlertEnabled ? 'Daily pace alerts on' : 'Daily pace alerts off'} ·{' '}
              Large spend &gt; {formatMoney(profile.largeExpenseThreshold, profile.currency)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
        >
          {unreadAlertCount > 0 ? `View Alerts (${unreadAlertCount})` : 'Manage Alerts'}
        </button>
      </section>

      {/* Category Budgets Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Category Limits
          </h2>
          <button
            type="button"
            onClick={onAddCategoryBudget}
            className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Category Limit
          </button>
        </div>

        {monthBudgets.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-8 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No category limits configured yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Set monthly targets for groceries, dining, or transport to get early smart alerts.
            </p>
            <button
              type="button"
              onClick={onAddCategoryBudget}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create Category Budget
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {monthBudgets.map((b) => {
              const cat = b.category as BudgetableCategory;
              const spent = categorySpendMap[cat] || 0;
              const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
              const isOver = pct >= 100;
              const isWarn = !isOver && pct >= b.warnAtPct;
              const remaining = b.limitAmount - spent;

              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onEditCategoryBudget(b)}
                  className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon category={cat} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {CATEGORY_META[cat].label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Alert at {b.warnAtPct}%
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100">
                        {formatMoney(spent, profile.currency)}
                      </div>
                      <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        of {formatMoney(b.limitAmount, profile.currency)}
                      </div>
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-2.5">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOver ? 'bg-rose-600' : isWarn ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    {isOver ? (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Over limit by {formatMoney(Math.abs(remaining), profile.currency)}
                      </span>
                    ) : isWarn ? (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Warning · {pct}% used
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        On track · {formatMoney(remaining, profile.currency)} left
                      </span>
                    )}
                    <span className="font-mono-num text-slate-400 dark:text-slate-500">
                      {pct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
