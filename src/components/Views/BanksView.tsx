import React from 'react';
import {
  Building2,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  MessageSquareText,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { BankAccount, CurrencyCode, formatMoney } from '../../types/finance';

export const BanksView: React.FC<{
  accounts: BankAccount[];
  currency: CurrencyCode;
  isSyncing: boolean;
  onSyncAccount: (account: BankAccount) => Promise<void>;
  onSyncAll: () => Promise<void>;
  onToggleAutoSync: (account: BankAccount) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onOpenConnectBank: () => void;
  onOpenCsvImport: () => void;
  onOpenSmsSync: () => void;
}> = ({
  accounts,
  currency,
  isSyncing,
  onSyncAccount,
  onSyncAll,
  onToggleAutoSync,
  onDeleteAccount,
  onOpenConnectBank,
  onOpenCsvImport,
  onOpenSmsSync,
}) => {
  const cashTotal = accounts
    .filter((a) => a.accountType !== 'credit')
    .reduce((s, a) => s + a.balance, 0);
  const creditTotal = accounts
    .filter((a) => a.accountType === 'credit')
    .reduce((s, a) => s + a.balance, 0);

  const formatSyncTime = (iso: string) => {
    try {
      const dt = new Date(iso);
      return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Recently';
    }
  };

  return (
    <div className="space-y-5">
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Linked Cash & Checking Balance
            </p>
            <div className="flex items-baseline gap-3 mt-1 flex-wrap">
              <span className="text-3xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoney(cashTotal, currency)}
              </span>
              {creditTotal !== 0 && (
                <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  Credit card balance: {formatMoney(creditTotal, currency)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenConnectBank}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Connect Bank
            </button>
            <button
              type="button"
              onClick={onOpenSmsSync}
              className="min-h-[44px] px-4 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
            >
              <MessageSquareText className="w-4 h-4" />
              Sync SMS Alert
            </button>
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Import CSV
            </button>
            {accounts.length > 0 && (
              <button
                type="button"
                onClick={onSyncAll}
                disabled={isSyncing}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-teal-600' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync All'}
              </button>
            )}
          </div>
        </div>
      </section>

      {accounts.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <Landmark className="w-6 h-6" />
          </div>
          <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            No bank accounts linked yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-5 leading-relaxed">
            Link a checking, savings, or credit account to pull purchases automatically, or import a bank statement CSV file.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onOpenConnectBank}
              className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Link First Account
            </button>
            <button
              type="button"
              onClick={onOpenSmsSync}
              className="min-h-[44px] px-5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageSquareText className="w-4 h-4" />
              Sync Bank SMS
            </button>
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="min-h-[44px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Import CSV Statement
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-2xl text-white font-display font-bold text-base flex items-center justify-center shrink-0"
                    style={{ backgroundColor: acc.accentColor || '#0D9488' }}
                    aria-hidden="true"
                  >
                    {acc.accountType === 'credit' ? (
                      <CreditCard className="w-5 h-5" />
                    ) : (
                      <Building2 className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {acc.institutionName} · {acc.accountName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                      {acc.accountType} · •••• {acc.mask}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-lg font-display font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(acc.balance, currency)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Synced {formatSyncTime(acc.lastSyncedAt)}
                  </div>
                </div>
              </div>

              <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggleAutoSync(acc)}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      acc.autoSync ? 'bg-teal-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {acc.autoSync ? 'Auto-sync on' : 'Auto-sync paused'}
                  </span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSyncAccount(acc)}
                    disabled={isSyncing}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    Sync
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAccount(acc.id)}
                    aria-label={`Remove ${acc.accountName}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
