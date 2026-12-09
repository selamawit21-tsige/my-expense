import {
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

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthKey(): string {
  return getMonthKey(getTodayIso());
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

const KEYWORD_RULES: Array<{ category: ExpenseCategory; keywords: string[] }> = [
  {
    category: 'groceries',
    keywords: [
      'shoa', 'queens', 'fresh corner', 'supermarket', 'whole foods', 'trader joe',
      'kroger', 'aldi', 'safeway', 'grocery', 'market', 'wegmans', 'sprouts', 'costco',
    ],
  },
  {
    category: 'dining',
    keywords: [
      'tomoca', 'kaldi', 'habesha', 'yod', 'bistro', 'coffee', 'starbucks', 'cafe',
      'restaurant', 'pizza', 'sushi', 'bakery', 'grill', 'ramen',
    ],
  },
  {
    category: 'transport',
    keywords: [
      'ride addis', 'feres', 'totalenergies', 'noc', 'uber', 'lyft', 'metro',
      'transit', 'shell', 'fuel', 'gas', 'parking', 'train', 'toll',
    ],
  },
  {
    category: 'bills',
    keywords: [
      'ethio telecom', 'electric', 'water', 'internet', 'utility', 'rent',
      'mortgage', 'insurance', 'icloud', 'google one',
    ],
  },
  {
    category: 'entertainment',
    keywords: [
      'netflix', 'spotify', 'apple music', 'cinema', 'amc', 'theater', 'hulu',
      'disney', 'steam', 'playstation', 'xbox', 'concert', 'museum', 'ticket',
    ],
  },
  {
    category: 'health',
    keywords: [
      'pharmacy', 'cvs', 'walgreens', 'dental', 'clinic', 'hospital', 'fitness',
      'gym', 'equinox', 'pilates', 'yoga', 'optometry', 'therapy',
    ],
  },
  {
    category: 'shopping',
    keywords: [
      'amazon', 'target', 'apple store', 'uniqlo', 'zara', 'nike', 'ikea',
      'best buy', 'sephora', 'nordstrom', 'etsy', 'home depot',
    ],
  },
  {
    category: 'travel',
    keywords: [
      'airline', 'delta', 'united', 'airways', 'airbnb', 'hotel', 'marriott',
      'hilton', 'expedia', 'booking.com', 'flight', 'lounge',
    ],
  },
  {
    category: 'income',
    keywords: ['payroll', 'direct deposit', 'salary', 'refund', 'dividend', 'interest'],
  },
];

export function categorizeMerchant(merchant: string, type: 'expense' | 'income' = 'expense'): ExpenseCategory {
  if (type === 'income') return 'income';
  const lower = merchant.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.category === 'income') continue;
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.category;
    }
  }
  return 'other';
}

export function isLikelyRecurringMerchant(merchant: string): boolean {
  const lower = merchant.toLowerCase();
  return [
    'netflix', 'spotify', 'icloud', 'verizon', 't-mobile', 'electric',
    'internet', 'rent', 'gym', 'fitness', 'insurance', 'hulu', 'disney',
  ].some((kw) => lower.includes(kw));
}

export interface ParsedCsvRow {
  date: string;
  merchant: string;
  amount: number;
  type: 'expense' | 'income';
  category: ExpenseCategory;
  isRecurring: boolean;
  note: string;
}

export function parseBankCsv(csvText: string): { rows: ParsedCsvRow[]; errors: string[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV file is empty.'] };
  }

  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c.includes('date')) ||
    firstCols.some((c) => c.includes('merchant') || c.includes('description') || c.includes('name')) ||
    firstCols.some((c) => c.includes('amount'));

  let dateIdx = 0;
  let descIdx = 1;
  let amountIdx = 2;
  let categoryIdx = -1;

  if (hasHeader) {
    const foundDate = firstCols.findIndex((c) => c.includes('date'));
    const foundDesc = firstCols.findIndex(
      (c) => c.includes('merchant') || c.includes('description') || c.includes('payee') || c.includes('name'),
    );
    const foundAmt = firstCols.findIndex((c) => c.includes('amount') || c.includes('debit') || c.includes('total'));
    const foundCat = firstCols.findIndex((c) => c.includes('category'));
    if (foundDate >= 0) dateIdx = foundDate;
    if (foundDesc >= 0) descIdx = foundDesc;
    if (foundAmt >= 0) amountIdx = foundAmt;
    if (foundCat >= 0) categoryIdx = foundCat;
  }

  const startRow = hasHeader ? 1 : 0;
  const rows: ParsedCsvRow[] = [];
  const errors: string[] = [];

  const normalizeDate = (raw: string): string | null => {
    const cleaned = raw.replace(/['"]/g, '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
    const slashMatch = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (slashMatch) {
      const m = slashMatch[1].padStart(2, '0');
      const d = slashMatch[2].padStart(2, '0');
      const y = slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];
      return `${y}-${m}-${d}`;
    }
    const parsed = new Date(cleaned);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return null;
  };

  for (let i = startRow; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 3) {
      errors.push(`Row ${i + 1}: expected at least 3 columns.`);
      continue;
    }
    const rawDate = cols[dateIdx] || '';
    const rawMerchant = (cols[descIdx] || '').replace(/\s+/g, ' ').trim();
    const rawAmt = (cols[amountIdx] || '')
      .replace(/etb|br/gi, '')
      .replace(/[$,£€\s]/g, '');
    const numericAmt = Number(rawAmt);
    const isoDate = normalizeDate(rawDate);

    if (!isoDate || !rawMerchant || Number.isNaN(numericAmt) || numericAmt === 0) {
      errors.push(`Row ${i + 1}: invalid date, merchant, or amount.`);
      continue;
    }

    // Standard bank CSV convention: negative amounts are expenses, or positive if all expenses
    const isIncome =
      rawMerchant.toLowerCase().includes('payroll') ||
      rawMerchant.toLowerCase().includes('deposit') ||
      rawMerchant.toLowerCase().includes('refund');
    const txType: 'expense' | 'income' = numericAmt > 0 && isIncome ? 'income' : numericAmt > 0 && !hasHeader ? 'expense' : numericAmt < 0 ? 'expense' : isIncome ? 'income' : 'expense';
    const absAmount = Math.round(Math.abs(numericAmt) * 100) / 100;

    let category = categorizeMerchant(rawMerchant, txType);
    if (categoryIdx >= 0 && cols[categoryIdx]) {
      const maybeCat = cols[categoryIdx].toLowerCase().trim() as ExpenseCategory;
      if (maybeCat in CATEGORY_META) {
        category = maybeCat;
      }
    }

    rows.push({
      date: isoDate,
      merchant: rawMerchant.slice(0, 80),
      amount: absAmount,
      type: txType,
      category,
      isRecurring: isLikelyRecurringMerchant(rawMerchant),
      note: 'Imported via bank CSV',
    });
  }

  return { rows, errors };
}

export interface ParsedSmsTransaction {
  date: string;
  merchant: string;
  amount: number;
  type: 'expense' | 'income';
  category: ExpenseCategory;
  isRecurring: boolean;
  note: string;
  detectedBank: string | null;
  detectedMask: string | null;
  detectedBalance: number | null;
  matchedAccountId: string | null;
  rawSnippet: string;
}

export const SAMPLE_ETHIOPIAN_SMS = [
  'Dear Customer, You have paid ETB 1,450.00 to Shoa Supermarket on 05/12/2026 14:22:10. Your current Telebirr account balance is ETB 8,390.50. Transaction ID: BL59K12P9A.',
  'Dear Customer, your Account 1000****4821 has been debited with ETB 480.00 on 05-Dec-2026 for Ride Addis Trip. Your Current Balance is ETB 73,810.00. Thank you for Banking with CBE.',
  'Dear Customer, You have received ETB 6,500.00 from Tigist Alemu on 04/12/2026. Your current Telebirr account balance is ETB 9,840.50.',
].join('\n\n');

const MONTH_ABBR: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

function parseSmsDate(text: string): string {
  // YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  // DD-MMM-YYYY (e.g. 05-Dec-2026)
  const monMatch = text.match(/\b(\d{1,2})[-/\s](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[-/\s](20\d{2})\b/i);
  if (monMatch) {
    const day = monMatch[1].padStart(2, '0');
    const month = MONTH_ABBR[monMatch[2].slice(0, 3).toLowerCase()] || '01';
    return `${monMatch[3]}-${month}-${day}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY (Ethiopian banks commonly use DD/MM/YYYY)
  const slashMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    // If second > 12, it's MM/DD/YYYY; otherwise DD/MM/YYYY
    const day = second > 12 ? String(second).padStart(2, '0') : String(first).padStart(2, '0');
    const month = second > 12 ? String(first).padStart(2, '0') : String(second).padStart(2, '0');
    return `${slashMatch[3]}-${month}-${day}`;
  }

  return getTodayIso();
}

export function parseEthiopianBankSms(
  rawText: string,
  accounts: BankAccount[],
): { items: ParsedSmsTransaction[]; unmatchedLines: number } {
  const blocks = rawText
    .split(/\n{2,}|(?=(?:Dear Customer|Your Account|Acct\s*\*+|You have (?:paid|transferred|received|sent|withdrawn|bought)))/i)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter((b) => b.length >= 10);

  const items: ParsedSmsTransaction[] = [];
  let unmatchedLines = 0;

  for (const msg of blocks) {
    const lower = msg.toLowerCase();

    const isCredit =
      /\b(credited|received|deposited|refunded)\b/i.test(msg) &&
      !/\b(debited|paid|transferred|sent|withdrawn|bought|purchase)\b/i.test(msg);
    const isDebit = /\b(debited|paid|transferred|sent|withdrawn|bought|purchase|payment|charged|deducted)\b/i.test(msg);

    if (!isCredit && !isDebit) {
      unmatchedLines += 1;
      continue;
    }

    const txType: 'expense' | 'income' = isCredit ? 'income' : 'expense';

    // Extract primary transaction amount
    const actionAmtMatch = msg.match(
      /(?:debited(?:\s+with)?|credited(?:\s+with)?|paid|transferred|received|withdrawn|bought(?:\s+airtime\s+of)?|sent|payment\s+of)\s*(?:ETB|Birr|Br\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    );
    let amount = actionAmtMatch ? Number(actionAmtMatch[1].replace(/,/g, '')) : NaN;

    if (Number.isNaN(amount) || amount <= 0) {
      const genericMatches = [...msg.matchAll(/(?:ETB|Birr|Br\.?)\s*([\d,]+(?:\.\d{1,2})?)/gi)];
      for (const m of genericMatches) {
        const idx = m.index ?? 0;
        const prefix = msg.slice(Math.max(0, idx - 25), idx).toLowerCase();
        if (!prefix.includes('balance') && !prefix.includes('bal')) {
          amount = Number(m[1].replace(/,/g, ''));
          break;
        }
      }
    }

    if (Number.isNaN(amount) || amount <= 0) {
      unmatchedLines += 1;
      continue;
    }

    // Extract updated balance if present
    const balMatch = msg.match(
      /(?:current\s+(?:telebirr\s+)?(?:account\s+)?balance|avail(?:able)?\s*bal(?:ance)?|new\s+balance|balance\s+is)\s*(?:is|:)?\s*(?:ETB|Birr|Br\.?)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    );
    const detectedBalance = balMatch ? Number(balMatch[1].replace(/,/g, '')) : null;

    // Detect institution & 4-digit mask
    let detectedBank: string | null = null;
    if (lower.includes('telebirr')) detectedBank = 'Telebirr';
    else if (lower.includes('cbe') || lower.includes('commercial bank')) detectedBank = 'Commercial Bank of Ethiopia';
    else if (lower.includes('dashen')) detectedBank = 'Dashen Bank';
    else if (lower.includes('awash')) detectedBank = 'Awash Bank';
    else if (lower.includes('abyssinia') || lower.includes('boa')) detectedBank = 'Bank of Abyssinia';

    const maskMatch = msg.match(/(?:\*{2,}|x{2,})(\d{4})\b/i);
    const detectedMask = maskMatch ? maskMatch[1] : null;

    // Match user's linked account
    let matchedAccountId: string | null = null;
    if (detectedMask) {
      const byMask = accounts.find((a) => a.mask === detectedMask);
      if (byMask) matchedAccountId = byMask.id;
    }
    if (!matchedAccountId && detectedBank) {
      const key = detectedBank.toLowerCase().split(' ')[0];
      const byBank = accounts.find(
        (a) =>
          a.institutionName.toLowerCase().includes(key) ||
          a.accountName.toLowerCase().includes(key),
      );
      if (byBank) matchedAccountId = byBank.id;
    }

    // Extract merchant / payee / sender
    let merchant = '';
    const merchantMatch = msg.match(
      /(?:\bto|\bat|\bfrom|\bfor)\s+([A-Za-z0-9][A-Za-z0-9\s&'.-]{2,45}?)(?=\s*(?:\(|on\s+\d|with\s+ETB|for\s+ETB|via\s+|Account\b|Acct\b|Your\b|Transaction\b|Ref\b|ID\b|Thank\b|\.|$))/i,
    );
    if (merchantMatch && merchantMatch[1]) {
      merchant = merchantMatch[1].replace(/\s+/g, ' ').trim();
    }
    if (!merchant || /^[\d\s-]+$/.test(merchant)) {
      if (lower.includes('airtime')) merchant = 'Ethio Telecom Airtime';
      else if (detectedBank) merchant = `${detectedBank} ${txType === 'income' ? 'Deposit' : 'Payment'}`;
      else merchant = txType === 'income' ? 'Bank Deposit' : 'Bank SMS Expense';
    }
    merchant = merchant.slice(0, 80);

    const date = parseSmsDate(msg);
    const category = categorizeMerchant(merchant, txType);

    const txIdMatch = msg.match(/(?:Transaction\s*ID|Ref(?:\s*No)?)\s*[:#]?\s*([A-Za-z0-9-]{4,24})/i);
    const noteParts = [
      detectedBank ? `${detectedBank} SMS` : 'Bank SMS alert',
      txIdMatch ? `Ref ${txIdMatch[1]}` : '',
    ].filter(Boolean);

    items.push({
      date,
      merchant,
      amount: Math.round(amount * 100) / 100,
      type: txType,
      category,
      isRecurring: isLikelyRecurringMerchant(merchant),
      note: noteParts.join(' · ').slice(0, 160),
      detectedBank,
      detectedMask,
      detectedBalance: detectedBalance !== null && !Number.isNaN(detectedBalance) ? detectedBalance : null,
      matchedAccountId,
      rawSnippet: msg.slice(0, 120),
    });
  }

  return { items, unmatchedLines };
}

export function generateSampleBankCsv(): string {
  const month = getCurrentMonthKey();
  return [
    'Date,Description,Amount,Category',
    `${month}-05,Shoa Supermarket,-1850.00,groceries`,
    `${month}-04,Tomoca Coffee,-260.00,dining`,
    `${month}-04,Ride Addis Trip,-420.00,transport`,
    `${month}-03,Ethio Telecom Fiber,-1850.00,bills`,
    `${month}-02,Queens Supermarket,-2490.00,groceries`,
    `${month}-01,Monthly Payroll Deposit,62000.00,income`,
  ].join('\n');
}

const SYNC_FEED_POOL: Array<{
  merchant: string;
  minAmt: number;
  maxAmt: number;
  category: ExpenseCategory;
  recurring?: boolean;
}> = [
  { merchant: 'Shoa Supermarket', minAmt: 750, maxAmt: 2400, category: 'groceries' },
  { merchant: 'Tomoca Coffee', minAmt: 180, maxAmt: 420, category: 'dining' },
  { merchant: 'Kaffa Bistro', minAmt: 550, maxAmt: 1200, category: 'dining' },
  { merchant: 'Ride Addis Trip', minAmt: 260, maxAmt: 680, category: 'transport' },
  { merchant: 'TotalEnergies Fuel', minAmt: 900, maxAmt: 2200, category: 'transport' },
  { merchant: 'Fresh Corner Market', minAmt: 650, maxAmt: 1900, category: 'groceries' },
  { merchant: 'Kenema Pharmacy', minAmt: 280, maxAmt: 950, category: 'health' },
  { merchant: 'Spotify Premium', minAmt: 550, maxAmt: 550, category: 'entertainment', recurring: true },
  { merchant: 'Edna Mall Retail', minAmt: 850, maxAmt: 2800, category: 'shopping' },
  { merchant: 'Ethiopian Electric Utility', minAmt: 950, maxAmt: 1650, category: 'bills', recurring: true },
];

export function generateSyncedTransactionsForAccount(
  account: BankAccount,
  userId: string,
  count = 2,
): Omit<Transaction, 'id'>[] {
  const today = getTodayIso();
  const monthKey = getMonthKey(today);
  const currentDay = Number(today.slice(8, 10)) || 5;
  const generated: Omit<Transaction, 'id'>[] = [];

  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * SYNC_FEED_POOL.length);
    const tpl = SYNC_FEED_POOL[idx];
    const amt =
      tpl.minAmt === tpl.maxAmt
        ? tpl.minAmt
        : Math.round((tpl.minAmt + Math.random() * (tpl.maxAmt - tpl.minAmt)) * 100) / 100;
    const dayOffset = Math.min(currentDay - 1, Math.floor(Math.random() * 3));
    const dayNum = String(Math.max(1, currentDay - dayOffset)).padStart(2, '0');
    const txDate = `${monthKey}-${dayNum}`;

    generated.push({
      userId,
      accountId: account.id,
      merchant: tpl.merchant,
      amount: amt,
      type: 'expense',
      category: tpl.category,
      date: txDate,
      monthKey,
      note: `Auto-synced from ${account.institutionName} ••${account.mask}`,
      source: 'bank_sync',
      isRecurring: Boolean(tpl.recurring),
    });
  }

  return generated;
}

export interface SmartAlertCandidate {
  id: string;
  dedupeKey: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  monthKey: string;
}

export function evaluateSmartAlerts(params: {
  profile: UserProfile;
  transactions: Transaction[];
  budgets: CategoryBudget[];
  monthKey: string;
}): SmartAlertCandidate[] {
  const { profile, transactions, budgets, monthKey } = params;
  const monthTx = transactions.filter((t) => t.monthKey === monthKey && t.type === 'expense');
  const totalSpent = monthTx.reduce((sum, t) => sum + t.amount, 0);
  const alerts: SmartAlertCandidate[] = [];
  const currency = profile.currency;

  // 1. Overall monthly budget threshold or exceeded
  if (profile.monthlyBudgetLimit > 0) {
    const pct = (totalSpent / profile.monthlyBudgetLimit) * 100;
    if (pct >= 100) {
      alerts.push({
        id: `alert_overall_over_${monthKey}`,
        dedupeKey: `overall_over_${monthKey}`,
        title: 'Monthly budget exceeded',
        message: `You have spent ${formatMoney(totalSpent, currency)} against your ${formatMoney(profile.monthlyBudgetLimit, currency)} limit (${Math.round(pct)}%).`,
        severity: 'critical',
        category: 'overall',
        monthKey,
      });
    } else if (pct >= profile.alertThresholdPct) {
      alerts.push({
        id: `alert_overall_warn_${monthKey}`,
        dedupeKey: `overall_warn_${monthKey}_${Math.floor(pct / 10) * 10}`,
        title: `Monthly budget at ${Math.round(pct)}%`,
        message: `${formatMoney(profile.monthlyBudgetLimit - totalSpent, currency)} left before hitting your ${formatMoney(profile.monthlyBudgetLimit, currency)} monthly limit.`,
        severity: 'warning',
        category: 'overall',
        monthKey,
      });
    }
  }

  // 2. Category budget alerts
  const catSpend: Record<string, number> = {};
  for (const t of monthTx) {
    catSpend[t.category] = (catSpend[t.category] || 0) + t.amount;
  }

  for (const b of budgets) {
    if (b.monthKey !== monthKey) continue;
    const spent = catSpend[b.category] || 0;
    const pct = b.limitAmount > 0 ? (spent / b.limitAmount) * 100 : 0;
    const label = CATEGORY_META[b.category]?.label || b.category;
    if (pct >= 100) {
      alerts.push({
        id: `alert_cat_over_${b.category}_${monthKey}`,
        dedupeKey: `cat_over_${b.category}_${monthKey}`,
        title: `${label} limit exceeded`,
        message: `${formatMoney(spent, currency)} spent vs ${formatMoney(b.limitAmount, currency)} limit (${Math.round(pct)}%).`,
        severity: 'critical',
        category: b.category,
        monthKey,
      });
    } else if (pct >= b.warnAtPct) {
      alerts.push({
        id: `alert_cat_warn_${b.category}_${monthKey}`,
        dedupeKey: `cat_warn_${b.category}_${monthKey}`,
        title: `${label} at ${Math.round(pct)}% of budget`,
        message: `${formatMoney(b.limitAmount - spent, currency)} remaining in your ${label} budget this month.`,
        severity: 'warning',
        category: b.category,
        monthKey,
      });
    }
  }

  // 3. Daily spending pace alert
  const todayIso = getTodayIso();
  if (profile.dailyPaceAlertEnabled && monthKey === getMonthKey(todayIso) && profile.monthlyBudgetLimit > 0) {
    const todaySpend = monthTx.filter((t) => t.date === todayIso).reduce((s, t) => s + t.amount, 0);
    const daysInMonth = getDaysInMonth(monthKey);
    const dailyAllowance = profile.monthlyBudgetLimit / daysInMonth;
    if (todaySpend > dailyAllowance * 1.5 && todaySpend > 25) {
      alerts.push({
        id: `alert_pace_${todayIso}`,
        dedupeKey: `pace_${todayIso}`,
        title: 'Higher daily spending pace',
        message: `Today's spend (${formatMoney(todaySpend, currency)}) is above your ${formatMoney(dailyAllowance, currency)}/day pace.`,
        severity: 'info',
        category: 'pace',
        monthKey,
      });
    }
  }

  // 4. Large single expense alert
  const recentLarge = monthTx
    .filter((t) => t.amount >= profile.largeExpenseThreshold)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (recentLarge) {
    alerts.push({
      id: `alert_large_${recentLarge.id}`,
      dedupeKey: `large_${recentLarge.id}`,
      title: `Large expense: ${recentLarge.merchant}`,
      message: `${formatMoney(recentLarge.amount, currency)} logged on ${recentLarge.date} under ${CATEGORY_META[recentLarge.category]?.label || recentLarge.category}.`,
      severity: 'info',
      category: recentLarge.category,
      monthKey,
    });
  }

  return alerts;
}

export interface MonthlyAnalytics {
  monthKey: string;
  totalExpense: number;
  totalIncome: number;
  netCashFlow: number;
  avgDailySpend: number;
  prevMonthExpense: number;
  momDeltaPct: number | null;
  categoryTotals: Array<{
    category: BudgetableCategory;
    label: string;
    color: string;
    amount: number;
    pct: number;
    txCount: number;
  }>;
  dailySeries: Array<{
    day: number;
    date: string;
    amount: number;
  }>;
  sixMonthTrend: Array<{
    monthKey: string;
    shortLabel: string;
    expense: number;
    income: number;
  }>;
  topMerchants: Array<{
    merchant: string;
    amount: number;
    count: number;
    category: ExpenseCategory;
  }>;
  recurringExpenses: Transaction[];
}

export function computeMonthlyAnalytics(
  transactions: Transaction[],
  monthKey: string,
): MonthlyAnalytics {
  const monthTx = transactions.filter((t) => t.monthKey === monthKey);
  const expenses = monthTx.filter((t) => t.type === 'expense');
  const incomes = monthTx.filter((t) => t.type === 'income');

  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
  const totalIncome = incomes.reduce((s, t) => s + t.amount, 0);
  const netCashFlow = totalIncome - totalExpense;

  const daysInMonth = getDaysInMonth(monthKey);
  const currentMonth = getCurrentMonthKey();
  const elapsedDays =
    monthKey === currentMonth
      ? Math.max(1, Number(getTodayIso().slice(8, 10)))
      : daysInMonth;
  const avgDailySpend = totalExpense / elapsedDays;

  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevMonthExpense = transactions
    .filter((t) => t.monthKey === prevMonthKey && t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const momDeltaPct =
    prevMonthExpense > 0
      ? ((totalExpense - prevMonthExpense) / prevMonthExpense) * 100
      : null;

  // Category breakdown
  const catMap = new Map<BudgetableCategory, { amount: number; count: number }>();
  for (const cat of BUDGETABLE_CATEGORIES) {
    catMap.set(cat, { amount: 0, count: 0 });
  }
  for (const tx of expenses) {
    const cat = (tx.category === 'income' ? 'other' : tx.category) as BudgetableCategory;
    const prev = catMap.get(cat) || { amount: 0, count: 0 };
    catMap.set(cat, { amount: prev.amount + tx.amount, count: prev.count + 1 });
  }

  const categoryTotals = Array.from(catMap.entries())
    .map(([category, data]) => ({
      category,
      label: CATEGORY_META[category].label,
      color: CATEGORY_META[category].color,
      amount: Math.round(data.amount * 100) / 100,
      pct: totalExpense > 0 ? (data.amount / totalExpense) * 100 : 0,
      txCount: data.count,
    }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  // Daily series
  const dailyMap = new Map<number, number>();
  for (const tx of expenses) {
    const dayNum = Number(tx.date.slice(8, 10));
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      dailyMap.set(dayNum, (dailyMap.get(dayNum) || 0) + tx.amount);
    }
  }
  const dailySeries = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const date = `${monthKey}-${String(day).padStart(2, '0')}`;
    return {
      day,
      date,
      amount: Math.round((dailyMap.get(day) || 0) * 100) / 100,
    };
  });

  // 6-month trend ending at monthKey
  const sixMonthTrend = Array.from({ length: 6 }, (_, idx) => {
    const mk = shiftMonthKey(monthKey, idx - 5);
    const [y, m] = mk.split('-').map(Number);
    const shortLabel = new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
    const mkTx = transactions.filter((t) => t.monthKey === mk);
    const exp = mkTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const inc = mkTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    return {
      monthKey: mk,
      shortLabel,
      expense: Math.round(exp * 100) / 100,
      income: Math.round(inc * 100) / 100,
    };
  });

  // Top merchants
  const merchantMap = new Map<string, { amount: number; count: number; category: ExpenseCategory }>();
  for (const tx of expenses) {
    const prev = merchantMap.get(tx.merchant) || { amount: 0, count: 0, category: tx.category };
    merchantMap.set(tx.merchant, {
      amount: prev.amount + tx.amount,
      count: prev.count + 1,
      category: tx.category,
    });
  }
  const topMerchants = Array.from(merchantMap.entries())
    .map(([merchant, val]) => ({
      merchant,
      amount: Math.round(val.amount * 100) / 100,
      count: val.count,
      category: val.category,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  const recurringExpenses = expenses
    .filter((t) => t.isRecurring)
    .sort((a, b) => b.amount - a.amount);

  return {
    monthKey,
    totalExpense,
    totalIncome,
    netCashFlow,
    avgDailySpend,
    prevMonthExpense,
    momDeltaPct,
    categoryTotals,
    dailySeries,
    sixMonthTrend,
    topMerchants,
    recurringExpenses,
  };
}

export function exportMonthlyReportCsv(transactions: Transaction[], monthKey: string, currency: CurrencyCode): string {
  const rows = transactions
    .filter((t) => t.monthKey === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date));
  const header = `Date,Merchant,Category,Type,Amount (${currency}),Source,Recurring,Note`;
  const body = rows.map((t) => {
    const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
    return [
      t.date,
      escape(t.merchant),
      CATEGORY_META[t.category]?.label || t.category,
      t.type,
      t.amount.toFixed(2),
      t.source,
      t.isRecurring ? 'Yes' : 'No',
      escape(t.note || ''),
    ].join(',');
  });
  return [header, ...body].join('\n');
}
