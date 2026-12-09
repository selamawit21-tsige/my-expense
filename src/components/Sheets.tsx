import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Building2,
  Check,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Info,
  LogIn,
  LogOut,
  MessageSquareText,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BANK_CATALOG,
  BankAccount,
  BUDGETABLE_CATEGORIES,
  BudgetableCategory,
  CATEGORY_META,
  CategoryBudget,
  CurrencyCode,
  ExpenseCategory,
  formatMoney,
  SmartAlert,
  Transaction,
  UserProfile,
} from '../types/finance';
import {
  categorizeMerchant,
  generateSampleBankCsv,
  getTodayIso,
  parseBankCsv,
  ParsedCsvRow,
  ParsedSmsTransaction,
  parseEthiopianBankSms,
  SAMPLE_ETHIOPIAN_SMS,
} from '../utils/financeEngine';
import { CategoryIcon } from './CategoryIcon';
import { PWAInstallButton } from './PWAControls';

const SheetWrapper: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 sm:hidden shrink-0" />
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
      </div>
    </div>
  );
};

/* 1. EXPENSE ADD / EDIT SHEET */
export const ExpenseSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  initialTx: Transaction | null;
  accounts: BankAccount[];
  currency: CurrencyCode;
  onSave: (payload: Omit<Transaction, 'id' | 'userId'>, existingId?: string) => Promise<void>;
  onDelete?: (txId: string) => Promise<void>;
}> = ({ open, onClose, initialTx, accounts, currency, onSave, onDelete }) => {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('groceries');
  const [accountId, setAccountId] = useState('manual_cash');
  const [date, setDate] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialTx) {
      setType(initialTx.type);
      setAmount(String(initialTx.amount));
      setMerchant(initialTx.merchant);
      setCategory(initialTx.category);
      setAccountId(initialTx.accountId);
      setDate(initialTx.date);
      setNote(initialTx.note);
      setIsRecurring(initialTx.isRecurring);
    } else {
      setType('expense');
      setAmount('');
      setMerchant('');
      setCategory('groceries');
      setAccountId(accounts[0]?.id || 'manual_cash');
      setDate(getTodayIso());
      setNote('');
      setIsRecurring(false);
    }
  }, [open, initialTx, accounts]);

  const handleMerchantChange = (val: string) => {
    setMerchant(val);
    if (!initialTx && val.trim().length >= 3) {
      setCategory(categorizeMerchant(val, type));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!merchant.trim()) {
      setError('Please enter a merchant or description.');
      return;
    }
    if (Number.isNaN(numeric) || numeric <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          accountId: accountId || 'manual_cash',
          merchant: merchant.trim().slice(0, 80),
          amount: Math.round(numeric * 100) / 100,
          type,
          category: type === 'income' ? 'income' : category,
          date,
          monthKey: date.slice(0, 7),
          note: note.trim().slice(0, 160),
          source: initialTx ? initialTx.source : 'manual',
          isRecurring,
        },
        initialTx?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetWrapper
      open={open}
      onClose={onClose}
      title={initialTx ? 'Edit Transaction' : 'Log Daily Transaction'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setType('expense');
              if (category === 'income') setCategory('groceries');
            }}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
              type === 'expense'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => {
              setType('income');
              setCategory('income');
            }}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
              type === 'income'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Income
          </button>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Amount ({currency})
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-h-[52px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Merchant or Payee
          </label>
          <input
            type="text"
            maxLength={80}
            placeholder="e.g., Shoa Supermarket, Tomoca Coffee"
            value={merchant}
            onChange={(e) => handleMerchantChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            required
          />
        </div>

        {type === 'expense' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Category
            </label>
            <div className="grid grid-cols-3 gap-2">
              {BUDGETABLE_CATEGORIES.map((cat) => {
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                      selected
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CategoryIcon category={cat} size="sm" />
                    <span className="truncate">{CATEGORY_META[cat].label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Account
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.institutionName} ••{acc.mask}
                </option>
              ))}
              <option value="manual_cash">Cash / Manual</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Note (optional)
          </label>
          <input
            type="text"
            maxLength={160}
            placeholder="Add a brief note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <label className="flex items-center justify-between min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
          <span className="text-sm text-slate-700 dark:text-slate-300">
            Mark as recurring monthly bill or subscription
          </span>
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="w-5 h-5 accent-teal-600 rounded"
          />
        </label>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          {initialTx && onDelete && (
            <button
              type="button"
              onClick={async () => {
                setSaving(true);
                try {
                  await onDelete(initialTx.id);
                  onClose();
                } finally {
                  setSaving(false);
                }
              }}
              disabled={saving}
              className="min-h-[48px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : initialTx ? 'Save Changes' : 'Add Transaction'}
          </button>
        </div>
      </form>
    </SheetWrapper>
  );
};

/* 2. CONNECT BANK ACCOUNT SHEET */
export const ConnectBankSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  currency: CurrencyCode;
  onConnect: (account: Omit<BankAccount, 'id' | 'userId'>) => Promise<void>;
}> = ({ open, onClose, currency, onConnect }) => {
  const [selectedCode, setSelectedCode] = useState(BANK_CATALOG[0].institutionCode);
  const [customBankName, setCustomBankName] = useState('');
  const [accountName, setAccountName] = useState(BANK_CATALOG[0].defaultAccountName);
  const [accountType, setAccountType] = useState<'checking' | 'savings' | 'credit'>(
    BANK_CATALOG[0].defaultType,
  );
  const [mask, setMask] = useState('4109');
  const [balance, setBalance] = useState('25000.00');
  const [autoSync, setAutoSync] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMask(String(Math.floor(1000 + Math.random() * 8999)));
  }, [open]);

  const selectedBank = BANK_CATALOG.find((b) => b.institutionCode === selectedCode);

  const handleSelectBank = (code: string) => {
    setSelectedCode(code);
    const found = BANK_CATALOG.find((b) => b.institutionCode === code);
    if (found) {
      setAccountName(found.defaultAccountName);
      setAccountType(found.defaultType);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isCustom = selectedCode === 'custom';
      await onConnect({
        institutionName: isCustom ? (customBankName.trim() || 'Local Bank').slice(0, 60) : selectedBank?.institutionName || 'Bank',
        institutionCode: isCustom ? 'custom' : selectedCode,
        accountName: accountName.trim().slice(0, 60) || 'Primary Account',
        accountType,
        mask: /^\d{4}$/.test(mask) ? mask : '0000',
        balance: Number(balance) || 0,
        autoSync,
        syncStatus: autoSync ? 'synced' : 'paused',
        lastSyncedAt: new Date().toISOString(),
        accentColor: selectedBank?.accentColor || '#0D9488',
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetWrapper open={open} onClose={onClose} title="Link Bank Account">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Connect an Open Banking feed connector to automatically pull card purchases, categorize merchants, and update your monthly budget limits.
        </p>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Choose Institution
          </label>
          <div className="grid grid-cols-2 gap-2">
            {BANK_CATALOG.map((bank) => {
              const active = selectedCode === bank.institutionCode;
              return (
                <button
                  key={bank.institutionCode}
                  type="button"
                  onClick={() => handleSelectBank(bank.institutionCode)}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: bank.accentColor }}
                  >
                    {bank.institutionName[0]}
                  </span>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {bank.institutionName}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedCode('custom')}
              className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 col-span-2 transition-colors ${
                selectedCode === 'custom'
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </span>
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Other / Credit Union
              </span>
            </button>
          </div>
        </div>

        {selectedCode === 'custom' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Bank Name
            </label>
            <input
              type="text"
              maxLength={60}
              placeholder="e.g., First Republic Credit Union"
              value={customBankName}
              onChange={(e) => setCustomBankName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              required
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Account Label
            </label>
            <input
              type="text"
              maxLength={60}
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Account Type
            </label>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as 'checking' | 'savings' | 'credit')}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="checking">Checking</option>
              <option value="savings">Savings</option>
              <option value="credit">Credit Card</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Last 4 Digits
            </label>
            <input
              type="text"
              maxLength={4}
              pattern="\d{4}"
              value={mask}
              onChange={(e) => setMask(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Current Balance ({currency})
            </label>
            <input
              type="number"
              step="0.01"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num"
              required
            />
          </div>
        </div>

        <label className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Enable automatic daily sync
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Automatically pull & categorize new spending
            </div>
          </div>
          <input
            type="checkbox"
            checked={autoSync}
            onChange={(e) => setAutoSync(e.target.checked)}
            className="w-5 h-5 accent-teal-600 rounded"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-50"
        >
          {saving ? 'Connecting...' : 'Connect & Sync Account'}
        </button>
      </form>
    </SheetWrapper>
  );
};

/* 3. CSV STATEMENT IMPORTER SHEET */
export const CsvImportSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  accounts: BankAccount[];
  currency: CurrencyCode;
  onImportRows: (accountId: string, rows: ParsedCsvRow[]) => Promise<void>;
}> = ({ open, onClose, accounts, currency, onImportRows }) => {
  const [accountId, setAccountId] = useState(accounts[0]?.id || 'manual_cash');
  const [parsedRows, setParsedRows] = useState<ParsedCsvRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (open) {
      setAccountId(accounts[0]?.id || 'manual_cash');
      setParsedRows([]);
      setParseErrors([]);
    }
  }, [open, accounts]);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    const res = parseBankCsv(text);
    setParsedRows(res.rows);
    setParseErrors(res.errors);
  };

  const handleLoadSample = () => {
    const csv = generateSampleBankCsv();
    const res = parseBankCsv(csv);
    setParsedRows(res.rows);
    setParseErrors(res.errors);
  };

  const handleDownloadSample = () => {
    const csv = generateSampleBankCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample_bank_statement.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    try {
      await onImportRows(accountId, parsedRows);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <SheetWrapper open={open} onClose={onClose} title="Import Bank Statement (CSV)">
      <div className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Upload a CSV export from your bank (columns: Date, Description, Amount). Merchants are automatically categorized and matched against your budgets.
        </p>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Target Bank Account
          </label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.institutionName} · {acc.accountName} (••{acc.mask})
              </option>
            ))}
            <option value="manual_cash">Manual Statement Import</option>
          </select>
        </div>

        <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 transition-colors cursor-pointer bg-slate-50/70 dark:bg-slate-800/30">
          <Upload className="w-6 h-6 text-teal-600 dark:text-teal-400 mb-2" />
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Choose bank CSV file
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Supports Chase, Bank of America, Monzo & standard CSV
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => handleFile(e.target.files?.[0] || null)}
            className="hidden"
          />
        </label>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Preview with sample CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download sample
          </button>
        </div>

        {parseErrors.length > 0 && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs">
            {parseErrors.slice(0, 3).join(' ')}
          </div>
        )}

        {parsedRows.length > 0 && (
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span>Ready to import ({parsedRows.length} transactions)</span>
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {parsedRows.map((r, i) => (
                <div key={i} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.merchant}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {r.date} · {CATEGORY_META[r.category]?.label}
                    </div>
                  </div>
                  <div
                    className={`font-mono-num font-semibold shrink-0 ${
                      r.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {r.type === 'income' ? '+' : '-'}
                    {formatMoney(r.amount, currency)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={parsedRows.length === 0 || importing}
          onClick={handleConfirmImport}
          className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-40"
        >
          {importing ? 'Importing...' : `Import ${parsedRows.length || ''} Transactions`}
        </button>
      </div>
    </SheetWrapper>
  );
};

/* 4. BUDGET LIMIT EDITOR SHEET */
export const BudgetEditSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  mode: 'overall' | 'category';
  initialCategory?: BudgetableCategory;
  existingBudget?: CategoryBudget | null;
  monthlyLimit: number;
  currency: CurrencyCode;
  onSaveOverall: (limitAmount: number) => Promise<void>;
  onSaveCategory: (category: BudgetableCategory, limitAmount: number, warnAtPct: number) => Promise<void>;
  onDeleteCategory?: (budgetId: string) => Promise<void>;
}> = ({
  open,
  onClose,
  mode,
  initialCategory,
  existingBudget,
  monthlyLimit,
  currency,
  onSaveOverall,
  onSaveCategory,
  onDeleteCategory,
}) => {
  const [category, setCategory] = useState<BudgetableCategory>(initialCategory || 'groceries');
  const [limitAmount, setLimitAmount] = useState('');
  const [warnAtPct, setWarnAtPct] = useState(80);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'overall') {
      setLimitAmount(String(monthlyLimit));
    } else {
      setCategory(existingBudget?.category || initialCategory || 'groceries');
      setLimitAmount(String(existingBudget?.limitAmount || 5000));
      setWarnAtPct(existingBudget?.warnAtPct || 80);
    }
  }, [open, mode, initialCategory, existingBudget, monthlyLimit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(limitAmount);
    if (Number.isNaN(numeric) || numeric <= 0) return;
    setSaving(true);
    try {
      if (mode === 'overall') {
        await onSaveOverall(Math.round(numeric * 100) / 100);
      } else {
        await onSaveCategory(category, Math.round(numeric * 100) / 100, warnAtPct);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetWrapper
      open={open}
      onClose={onClose}
      title={mode === 'overall' ? 'Monthly Overall Budget' : 'Category Budget Limit'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'category' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Category
            </label>
            <div className="grid grid-cols-3 gap-2">
              {BUDGETABLE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  disabled={Boolean(existingBudget)}
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                    category === cat
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  } ${existingBudget ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  <CategoryIcon category={cat} size="sm" />
                  <span className="truncate">{CATEGORY_META[cat].label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Monthly Limit ({currency})
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={limitAmount}
            onChange={(e) => setLimitAmount(e.target.value)}
            className="w-full min-h-[52px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            required
          />
        </div>

        {mode === 'category' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Smart Notification Threshold
              </label>
              <span className="text-xs font-mono-num font-semibold text-teal-700 dark:text-teal-300">
                Alert at {warnAtPct}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={warnAtPct}
              onChange={(e) => setWarnAtPct(Number(e.target.value))}
              className="w-full accent-teal-600 h-2 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
              <span>Early (50%)</span>
              <span>Balanced (80%)</span>
              <span>Late (95%)</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          {mode === 'category' && existingBudget && onDeleteCategory && (
            <button
              type="button"
              onClick={async () => {
                setSaving(true);
                try {
                  await onDeleteCategory(existingBudget.id);
                  onClose();
                } finally {
                  setSaving(false);
                }
              }}
              className="min-h-[48px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-sm font-medium flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Remove
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Budget Limit'}
          </button>
        </div>
      </form>
    </SheetWrapper>
  );
};

/* 5. SMART NOTIFICATIONS & ALERT RULES SHEET */
export const NotificationsSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  alerts: SmartAlert[];
  profile: UserProfile;
  onMarkRead: (alertId: string) => Promise<void>;
  onDismiss: (alertId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onUpdateAlertRules: (patch: {
    alertThresholdPct: number;
    dailyPaceAlertEnabled: boolean;
    largeExpenseThreshold: number;
  }) => Promise<void>;
}> = ({
  open,
  onClose,
  alerts,
  profile,
  onMarkRead,
  onDismiss,
  onMarkAllRead,
  onUpdateAlertRules,
}) => {
  const [tab, setTab] = useState<'inbox' | 'rules'>('inbox');
  const [thresholdPct, setThresholdPct] = useState(profile.alertThresholdPct);
  const [paceEnabled, setPaceEnabled] = useState(profile.dailyPaceAlertEnabled);
  const [largeAmt, setLargeAmt] = useState(String(profile.largeExpenseThreshold));
  const [savingRules, setSavingRules] = useState(false);

  useEffect(() => {
    if (!open) return;
    setThresholdPct(profile.alertThresholdPct);
    setPaceEnabled(profile.dailyPaceAlertEnabled);
    setLargeAmt(String(profile.largeExpenseThreshold));
  }, [open, profile]);

  const activeAlerts = alerts.filter((a) => !a.isDismissed);

  const renderSeverityIcon = (severity: SmartAlert['severity']) => {
    if (severity === 'critical') {
      return (
        <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4" />
        </span>
      );
    }
    if (severity === 'warning') {
      return (
        <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </span>
      );
    }
    return (
      <span className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
        <Info className="w-4 h-4" />
      </span>
    );
  };

  return (
    <SheetWrapper open={open} onClose={onClose} title="Smart Notifications">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
              tab === 'inbox'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Alerts ({activeAlerts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
              tab === 'rules'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Alert Rules
          </button>
        </div>

        {tab === 'inbox' ? (
          <div className="space-y-3">
            {activeAlerts.some((a) => !a.isRead) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              </div>
            )}

            {activeAlerts.length === 0 ? (
              <div className="py-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  All budgets are looking calm
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Smart alerts appear automatically when you approach limits or spend faster than your daily pace.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`py-3.5 flex items-start gap-3 ${alert.isRead ? 'opacity-70' : ''}`}
                  >
                    {renderSeverityIcon(alert.severity)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {alert.title}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                          {alert.severity === 'critical'
                            ? 'Over Limit'
                            : alert.severity === 'warning'
                              ? 'Warning'
                              : 'Insight'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {alert.message}
                      </p>
                      <div className="flex items-center gap-3 mt-2">
                        {!alert.isRead && (
                          <button
                            type="button"
                            onClick={() => onMarkRead(alert.id)}
                            className="text-xs font-medium text-teal-700 dark:text-teal-300 hover:underline py-1"
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDismiss(alert.id)}
                          className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 py-1"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingRules(true);
              try {
                await onUpdateAlertRules({
                  alertThresholdPct: thresholdPct,
                  dailyPaceAlertEnabled: paceEnabled,
                  largeExpenseThreshold: Math.max(10, Number(largeAmt) || 150),
                });
                setTab('inbox');
              } finally {
                setSavingRules(false);
              }
            }}
            className="space-y-4"
          >
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Monthly Budget Warning
                </span>
                <span className="text-xs font-mono-num font-semibold text-teal-700 dark:text-teal-300">
                  {thresholdPct}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                step={5}
                value={thresholdPct}
                onChange={(e) => setThresholdPct(Number(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Notify you when overall spending reaches {thresholdPct}% of your monthly limit.
              </p>
            </div>

            <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Daily Spending Pace Alert
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Flag days when spending exceeds 1.5x your daily allowance
                </div>
              </div>
              <input
                type="checkbox"
                checked={paceEnabled}
                onChange={(e) => setPaceEnabled(e.target.checked)}
                className="w-5 h-5 accent-teal-600 rounded shrink-0"
              />
            </label>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
              <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-1.5">
                Large Single-Expense Alert ({profile.currency})
              </label>
              <input
                type="number"
                min="10"
                step="5"
                value={largeAmt}
                onChange={(e) => setLargeAmt(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Alert whenever a synced or logged purchase exceeds this amount.
              </p>
            </div>

            <button
              type="submit"
              disabled={savingRules}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors"
            >
              {savingRules ? 'Saving rules...' : 'Save Notification Rules'}
            </button>
          </form>
        )}
      </div>
    </SheetWrapper>
  );
};

/* 6. PROFILE & PREFERENCES SHEET */
export const SettingsSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  userEmail: string | null;
  userPhotoUrl: string | null;
  isCloudSignedIn: boolean;
  profile: UserProfile;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onChangeCurrency: (c: CurrencyCode) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSeedStarterPack: () => Promise<void>;
  canSeedStarter: boolean;
}> = ({
  open,
  onClose,
  userEmail,
  userPhotoUrl,
  isCloudSignedIn,
  profile,
  theme,
  onToggleTheme,
  onChangeCurrency,
  onSignInGoogle,
  onSignOut,
  onSeedStarterPack,
  canSeedStarter,
}) => {
  const [busy, setBusy] = useState(false);

  return (
    <SheetWrapper open={open} onClose={onClose} title="Workspace & Preferences">
      <div className="space-y-4">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {userPhotoUrl ? (
              <img
                src={userPhotoUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-2xl object-cover shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white font-display font-bold flex items-center justify-center shrink-0">
                {profile.displayName[0]?.toUpperCase() || 'M'}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isCloudSignedIn ? userEmail : 'Local preview · Sign in to sync across devices'}
              </div>
            </div>
          </div>

          {isCloudSignedIn ? (
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onSignOut();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onSignInGoogle();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 hover:bg-slate-800 dark:hover:bg-teal-500"
            >
              <LogIn className="w-4 h-4" />
              Sign in
            </button>
          )}
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Appearance
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light and dark surfaces
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <label className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-2">
            Display Currency
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {(['ETB', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'] as CurrencyCode[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeCurrency(c)}
                className={`min-h-[44px] rounded-xl border text-xs font-mono-num font-semibold transition-colors ${
                  profile.currency === c
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <PWAInstallButton variant="card" />

        {isCloudSignedIn && canSeedStarter && (
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Sample Starter Pack
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Add 2 linked banks, 3 budgets, and 5 expenses to explore
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onSeedStarterPack();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 hover:bg-teal-500"
            >
              {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Load Data
            </button>
          </div>
        )}
      </div>
    </SheetWrapper>
  );
};

/* 7. ETHIOPIAN BANK & TELEBIRR SMS SYNC SHEET */
export const SmsSyncSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  accounts: BankAccount[];
  currency: CurrencyCode;
  onImportSms: (fallbackAccountId: string, items: ParsedSmsTransaction[]) => Promise<void>;
}> = ({ open, onClose, accounts, currency, onImportSms }) => {
  const [smsText, setSmsText] = useState('');
  const [fallbackAccountId, setFallbackAccountId] = useState(accounts[0]?.id || 'manual_cash');
  const [parsedItems, setParsedItems] = useState<ParsedSmsTransaction[]>([]);
  const [unmatchedCount, setUnmatchedCount] = useState(0);
  const [clipboardError, setClipboardError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSmsText('');
      setParsedItems([]);
      setUnmatchedCount(0);
      setClipboardError('');
      setFallbackAccountId(accounts[0]?.id || 'manual_cash');
    }
  }, [open, accounts]);

  const runParse = (text: string) => {
    setSmsText(text);
    setClipboardError('');
    if (!text.trim()) {
      setParsedItems([]);
      setUnmatchedCount(0);
      return;
    }
    const res = parseEthiopianBankSms(text, accounts);
    setParsedItems(res.items);
    setUnmatchedCount(res.unmatchedLines);
  };

  const handlePasteFromClipboard = async () => {
    setClipboardError('');
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setClipboardError('Clipboard button unavailable here — paste directly into the box below.');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardError('Your clipboard is empty. Copy an SMS from Telebirr or your bank first.');
        return;
      }
      runParse(text);
    } catch {
      setClipboardError('Browser blocked automatic clipboard read — tap inside the box below and paste.');
    }
  };

  const handleCategoryChange = (idx: number, category: ExpenseCategory) => {
    setParsedItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, category } : item)),
    );
  };

  const handleAccountMatchChange = (idx: number, accountId: string) => {
    setParsedItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, matchedAccountId: accountId } : item)),
    );
  };

  const handleSave = async () => {
    if (parsedItems.length === 0) return;
    setSaving(true);
    try {
      await onImportSms(fallbackAccountId, parsedItems);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <SheetWrapper open={open} onClose={onClose} title="Sync Bank & Telebirr SMS">
      <div className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Copy one or more transaction SMS alerts from <strong>Telebirr</strong>, <strong>CBE</strong>, <strong>Dashen</strong>, <strong>Awash</strong>, or <strong>Bank of Abyssinia</strong> and paste them below. Amounts, dates, merchants, and updated balances are extracted automatically.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePasteFromClipboard}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-500 transition-colors"
          >
            <ClipboardPaste className="w-4 h-4" />
            Paste from Clipboard
          </button>
          <button
            type="button"
            onClick={() => runParse(SAMPLE_ETHIOPIAN_SMS)}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <MessageSquareText className="w-4 h-4" />
            Try Sample CBE & Telebirr SMS
          </button>
        </div>

        {clipboardError && (
          <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 p-2.5 rounded-xl">
            {clipboardError}
          </p>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            SMS Alert Text (paste single or multiple messages)
          </label>
          <textarea
            rows={4}
            value={smsText}
            onChange={(e) => runParse(e.target.value)}
            placeholder="Paste SMS here, e.g. Dear Customer, You have paid ETB 1,450.00 to Shoa Supermarket on 05/12/2026. Your current Telebirr account balance is ETB 8,390.50."
            className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Default Account (when SMS doesn&apos;t show account digits)
          </label>
          <select
            value={fallbackAccountId}
            onChange={(e) => setFallbackAccountId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.institutionName} · {acc.accountName} (••{acc.mask})
              </option>
            ))}
            <option value="manual_cash">Manual / Unlinked SMS</option>
          </select>
        </div>

        {unmatchedCount > 0 && parsedItems.length === 0 && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs">
            Could not detect a valid transaction amount in that message. Make sure it includes the ETB amount and words like paid, debited, transferred, credited, or received.
          </div>
        )}

        {parsedItems.length > 0 && (
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span>Detected {parsedItems.length} SMS transaction{parsedItems.length === 1 ? '' : 's'}</span>
              <span className="text-[11px] text-teal-700 dark:text-teal-300">
                Auto-categorized
              </span>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {parsedItems.map((item, idx) => (
                <div key={idx} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.merchant}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.date} · {item.detectedBank || 'SMS Alert'}
                        {item.detectedMask ? ` (••${item.detectedMask})` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-mono-num font-bold ${
                          item.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatMoney(item.amount, currency)}
                      </div>
                      {item.detectedBalance !== null && (
                        <div className="text-[11px] font-mono-num text-teal-700 dark:text-teal-300">
                          New bal: {formatMoney(item.detectedBalance, currency)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={item.category}
                      onChange={(e) => handleCategoryChange(idx, e.target.value as ExpenseCategory)}
                      disabled={item.type === 'income'}
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      {item.type === 'income' ? (
                        <option value="income">Income</option>
                      ) : (
                        BUDGETABLE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_META[cat].label}
                          </option>
                        ))
                      )}
                    </select>

                    <select
                      value={item.matchedAccountId || fallbackAccountId}
                      onChange={(e) => handleAccountMatchChange(idx, e.target.value)}
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.institutionName} ••{acc.mask}
                        </option>
                      ))}
                      <option value="manual_cash">Manual / Other</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={parsedItems.length === 0 || saving}
          onClick={handleSave}
          className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-40"
        >
          {saving
            ? 'Saving SMS transactions...'
            : `Save ${parsedItems.length || ''} SMS Transaction${parsedItems.length === 1 ? '' : 's'}`}
        </button>
      </div>
    </SheetWrapper>
  );
};
