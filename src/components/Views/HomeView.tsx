import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Landmark,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  BankAccount,
  CATEGORY_META,
  formatMoney,
  SmartAlert,
  Transaction,
  UserProfile,
} from '../../types/finance';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  getDaysInMonth,
  getTodayIso,
} from '../../utils/financeEngine';
import { BudgetRingGauge } from '../Charts';
import { CategoryIcon } from '../CategoryIcon';

export const HomeView: React.FC<{
  profile: UserProfile;
  accounts: BankAccount[];
  transactions: Transaction[];
  alerts: SmartAlert[];
  isSyncing: boolean;
  isCloudSignedIn: boolean;
  onSyncAll: () => Promise<void>;
  onOpenAddExpense: () => void;
  onOpenSmsSync: () => void;
  onOpenConnectBank: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenBudgetEdit: () => void;
  onOpenNotifications: () => void;
  onSignInGoogle: () => Promise<void>;
  onExitDemo: () => void;
}> = ({
  profile,
  accounts,
  transactions,
  alerts,
  isSyncing,
  isCloudSignedIn,
  onSyncAll,
  onOpenAddExpense,
  onOpenSmsSync,
  onOpenConnectBank,
  onEditTransaction,
  onOpenBudgetEdit,
  onOpenNotifications,
  onSignInGoogle,
  onExitDemo,
}) => {
  const monthKey = getCurrentMonthKey();
  const todayIso = getTodayIso();
  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const monthExpenses = useMemo(
    () =>
      transactions.filter(
        (t) => t.monthKey === monthKey && t.type === 'expense',
      ),
    [transactions, monthKey],
  );

  const monthSpent = useMemo(
    () => monthExpenses.reduce((s, t) => s + t.amount, 0),
    [monthExpenses],
  );

  const todaySpent = useMemo(
    () =>
      monthExpenses
        .filter((t) => t.date === todayIso)
        .reduce((s, t) => s + t.amount, 0),
    [monthExpenses, todayIso],
  );

  const daysInMonth = getDaysInMonth(monthKey);
  const currentDay = Math.max(1, Number(todayIso.slice(8, 10)));
  const remainingDays = Math.max(1, daysInMonth - currentDay + 1);
  const remainingBudget = profile.monthlyBudgetLimit - monthSpent;
  const safePerDay = Math.max(0, remainingBudget / remainingDays);

  const dayChips = useMemo(() => {
    const count = Math.min(currentDay, 10);
    return Array.from({ length: count }, (_, idx) => {
      const d = currentDay - idx;
      const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
      const [y, m, day] = iso.split('-').map(Number);
      const dt = new Date(y, m - 1, day);
      return {
        iso,
        weekday: dt.toLocaleDateString('en-US', { weekday: 'narrow' }),
        dayNum: d,
      };
    });
  }, [currentDay, monthKey]);

  const filteredTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((t) => t.monthKey === monthKey)
      .filter((t) => (selectedDate === 'all' ? true : t.date === selectedDate))
      .filter((t) => {
        if (!q) return true;
        return (
          t.merchant.toLowerCase().includes(q) ||
          CATEGORY_META[t.category]?.label.toLowerCase().includes(q) ||
          (t.note && t.note.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, monthKey, selectedDate, searchQuery]);

  const unreadAlerts = alerts.filter((a) => !a.isDismissed && !a.isRead);
  const topAlert = unreadAlerts[0] || alerts.find((a) => !a.isDismissed) || null;

  const accountLookup = useMemo(() => {
    const map = new Map<string, BankAccount>();
    for (const a of accounts) map.set(a.id, a);
    return map;
  }, [accounts]);

  return (
    <div className="space-y-5">
      {!isCloudSignedIn && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Interactive demo workspace
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Sign in with Google to start your own clean expense list and save everything to your account.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExitDemo}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Back to Sign In
            </button>
            <button
              type="button"
              onClick={onSignInGoogle}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold whitespace-nowrap hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
            >
              Sign in with Google
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Focal Anchor Card: Monthly Spending & Safe-to-Spend */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {formatMonthLabel(monthKey)} · Monthly Budget
              </p>
              <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                <span className="text-3xl sm:text-4xl font-display font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoney(monthSpent, profile.currency)}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400 font-mono-num">
                  spent
                </span>
              </div>

              <div className="flex items-center gap-2 mt-2 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
                {remainingBudget >= 0 ? (
                  <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {formatMoney(remainingBudget, profile.currency)} remaining
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {formatMoney(Math.abs(remainingBudget), profile.currency)} over limit
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {formatMoney(safePerDay, profile.currency)}/day safe pace
                </span>
              </div>
            </div>

            <BudgetRingGauge
              spent={monthSpent}
              limit={profile.monthlyBudgetLimit}
              currency={profile.currency}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="min-h-[46px] px-3 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-800 dark:hover:bg-teal-500 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Log Expense</span>
            </button>

            <button
              type="button"
              onClick={onOpenSmsSync}
              className="min-h-[46px] px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap"
            >
              <MessageSquareText className="w-4 h-4 shrink-0" />
              <span>Paste SMS</span>
            </button>

            {accounts.length === 0 ? (
              <button
                type="button"
                onClick={onOpenConnectBank}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Landmark className="w-4 h-4 shrink-0" />
                <span>Add Bank</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSyncAll}
                disabled={isSyncing}
                className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 shrink-0 ${isSyncing ? 'animate-spin text-teal-600' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Demo Sync'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenBudgetEdit}
              className="min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Edit Limit
            </button>
          </div>
        </section>

        {/* Daily Summary & Smart Alert Card */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Today's Spend ({todayIso})
              </p>
              <p className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {formatMoney(todaySpent, profile.currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Auto-Sync Banks
              </p>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                {accounts.filter((a) => a.autoSync).length} of {accounts.length} active
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Smart Budget Alert
              </span>
              <button
                type="button"
                onClick={onOpenNotifications}
                className="text-xs font-medium text-teal-700 dark:text-teal-300 hover:underline inline-flex items-center gap-1 py-1"
              >
                <span>All alerts ({alerts.filter((a) => !a.isDismissed).length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topAlert ? (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="w-full text-left p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-start gap-3"
              >
                {topAlert.severity === 'critical' ? (
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {topAlert.title}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {topAlert.message}
                  </div>
                </div>
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Your spending pace is healthy and within all limits.</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Daily Activity & Date Scroller */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Daily Expenses & Activity
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant or category"
              className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {/* Horizontal Date Scroller */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedDate('all')}
            className={`min-h-[44px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedDate === 'all'
                ? 'bg-slate-900 dark:bg-teal-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            All Month
          </button>
          {dayChips.map((chip) => {
            const active = selectedDate === chip.iso;
            return (
              <button
                key={chip.iso}
                type="button"
                onClick={() => setSelectedDate(chip.iso)}
                className={`min-h-[44px] min-w-[48px] px-3 rounded-full text-xs font-medium whitespace-nowrap shrink-0 flex items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span className="opacity-75">{chip.weekday}</span>
                <span className="font-mono-num font-semibold">{chip.dayNum}</span>
              </button>
            );
          })}
        </div>

        {filteredTx.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {transactions.length === 0
                ? 'No expenses saved yet'
                : 'No transactions found for this view'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-5 leading-relaxed">
              {transactions.length === 0
                ? 'Log your first daily expense or paste a CBE / Telebirr SMS alert to start tracking your budget.'
                : 'Try clearing your search or selecting All Month above.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenAddExpense}
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Log First Expense
              </button>
              <button
                type="button"
                onClick={onOpenSmsSync}
                className="min-h-[44px] px-4 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
              >
                <MessageSquareText className="w-4 h-4" />
                Paste Bank SMS
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTx.map((tx) => {
              const acc = accountLookup.get(tx.accountId);
              const catLabel = CATEGORY_META[tx.category]?.label || tx.category;
              const sourceLabel =
                tx.source === 'bank_sync'
                  ? 'Auto-synced'
                  : tx.source === 'sms_alert'
                    ? 'SMS alert'
                    : tx.source === 'csv_import'
                      ? 'CSV import'
                      : 'Manual';

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full min-h-[64px] py-3 px-1.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon category={tx.category} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.merchant}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        <span>{catLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{acc ? `${acc.institutionName} ••${acc.mask}` : 'Manual'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{tx.date.slice(5)}</span>
                        <span className="hidden sm:inline" aria-hidden="true">·</span>
                        <span className="hidden sm:inline">{sourceLabel}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-semibold font-mono-num ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, profile.currency)}
                    </div>
                    {tx.isRecurring && (
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        Recurring
                      </div>
                    )}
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
