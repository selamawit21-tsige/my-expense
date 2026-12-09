export type CurrencyCode = 'ETB' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';

export type ExpenseCategory =
  | 'groceries'
  | 'dining'
  | 'transport'
  | 'bills'
  | 'shopping'
  | 'health'
  | 'entertainment'
  | 'travel'
  | 'income'
  | 'other';

export type BudgetableCategory = Exclude<ExpenseCategory, 'income'>;

export interface UserProfile {
  userId: string;
  displayName: string;
  currency: CurrencyCode;
  monthlyBudgetLimit: number;
  alertThresholdPct: number;
  dailyPaceAlertEnabled: boolean;
  largeExpenseThreshold: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BankAccount {
  id: string;
  userId: string;
  institutionName: string;
  institutionCode: string;
  accountName: string;
  accountType: 'checking' | 'savings' | 'credit';
  mask: string;
  balance: number;
  autoSync: boolean;
  syncStatus: 'synced' | 'syncing' | 'paused';
  lastSyncedAt: string;
  accentColor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  merchant: string;
  amount: number;
  type: 'expense' | 'income';
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  note: string;
  source: 'bank_sync' | 'csv_import' | 'sms_alert' | 'manual';
  isRecurring: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryBudget {
  id: string;
  userId: string;
  category: BudgetableCategory;
  monthKey: string;
  limitAmount: number;
  warnAtPct: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SmartAlert {
  id: string;
  userId: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  monthKey: string;
  dedupeKey: string;
  isRead: boolean;
  isDismissed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  color: string;
  softBg: string;
  textColor: string;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  groceries: {
    id: 'groceries',
    label: 'Groceries',
    color: '#0D9488',
    softBg: 'bg-teal-50 dark:bg-teal-950/60',
    textColor: 'text-teal-700 dark:text-teal-300',
  },
  dining: {
    id: 'dining',
    label: 'Dining',
    color: '#EA580C',
    softBg: 'bg-orange-50 dark:bg-orange-950/60',
    textColor: 'text-orange-700 dark:text-orange-300',
  },
  transport: {
    id: 'transport',
    label: 'Transport',
    color: '#2563EB',
    softBg: 'bg-blue-50 dark:bg-blue-950/60',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  bills: {
    id: 'bills',
    label: 'Bills & Utilities',
    color: '#4F46E5',
    softBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    textColor: 'text-indigo-700 dark:text-indigo-300',
  },
  shopping: {
    id: 'shopping',
    label: 'Shopping',
    color: '#DB2777',
    softBg: 'bg-pink-50 dark:bg-pink-950/60',
    textColor: 'text-pink-700 dark:text-pink-300',
  },
  health: {
    id: 'health',
    label: 'Health & Care',
    color: '#16A34A',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    textColor: 'text-emerald-700 dark:text-emerald-300',
  },
  entertainment: {
    id: 'entertainment',
    label: 'Entertainment',
    color: '#9333EA',
    softBg: 'bg-purple-50 dark:bg-purple-950/60',
    textColor: 'text-purple-700 dark:text-purple-300',
  },
  travel: {
    id: 'travel',
    label: 'Travel',
    color: '#0284C7',
    softBg: 'bg-sky-50 dark:bg-sky-950/60',
    textColor: 'text-sky-700 dark:text-sky-300',
  },
  income: {
    id: 'income',
    label: 'Income',
    color: '#059669',
    softBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    textColor: 'text-emerald-700 dark:text-emerald-300',
  },
  other: {
    id: 'other',
    label: 'Other',
    color: '#64748B',
    softBg: 'bg-slate-100 dark:bg-slate-800',
    textColor: 'text-slate-700 dark:text-slate-300',
  },
};

export const BUDGETABLE_CATEGORIES: BudgetableCategory[] = [
  'groceries',
  'dining',
  'transport',
  'bills',
  'shopping',
  'health',
  'entertainment',
  'travel',
  'other',
];

export const CURRENCY_CONFIG: Record<CurrencyCode, { symbol: string; locale: string }> = {
  ETB: { symbol: 'ETB', locale: 'en-ET' },
  USD: { symbol: '$', locale: 'en-US' },
  EUR: { symbol: '€', locale: 'de-DE' },
  GBP: { symbol: '£', locale: 'en-GB' },
  CAD: { symbol: 'CA$', locale: 'en-CA' },
  AUD: { symbol: 'A$', locale: 'en-AU' },
};

export function formatMoney(amount: number, currency: CurrencyCode = 'ETB', compact = false): string {
  const cfg = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.ETB;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: compact && Math.abs(amount) >= 1000 ? 1 : 2,
      notation: compact && Math.abs(amount) >= 10000 ? 'compact' : 'standard',
    }).format(amount);
  } catch {
    return `${cfg.symbol} ${amount.toFixed(2)}`;
  }
}

export interface BankCatalogItem {
  institutionCode: string;
  institutionName: string;
  accentColor: string;
  defaultAccountName: string;
  defaultType: 'checking' | 'savings' | 'credit';
}

export const BANK_CATALOG: BankCatalogItem[] = [
  {
    institutionCode: 'cbe',
    institutionName: 'Commercial Bank of Ethiopia',
    accentColor: '#6D28D9',
    defaultAccountName: 'CBE Everyday Checking',
    defaultType: 'checking',
  },
  {
    institutionCode: 'dashen',
    institutionName: 'Dashen Bank',
    accentColor: '#1E3A8A',
    defaultAccountName: 'Dashen Amole Account',
    defaultType: 'checking',
  },
  {
    institutionCode: 'awash',
    institutionName: 'Awash Bank',
    accentColor: '#0F766E',
    defaultAccountName: 'Awash Birr Checking',
    defaultType: 'checking',
  },
  {
    institutionCode: 'boa_et',
    institutionName: 'Bank of Abyssinia',
    accentColor: '#B45309',
    defaultAccountName: 'Abyssinia Savings',
    defaultType: 'savings',
  },
  {
    institutionCode: 'telebirr',
    institutionName: 'Telebirr Wallet',
    accentColor: '#0284C7',
    defaultAccountName: 'Telebirr Mobile Wallet',
    defaultType: 'checking',
  },
  {
    institutionCode: 'chase',
    institutionName: 'Chase',
    accentColor: '#1D4ED8',
    defaultAccountName: 'Total Checking',
    defaultType: 'checking',
  },
];
