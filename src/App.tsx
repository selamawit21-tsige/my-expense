import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Home,
  Landmark,
  PieChart,
  Plus,
  Target,
  User as UserIcon,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeId,
} from './firebase';
import {
  BankAccount,
  BudgetableCategory,
  CategoryBudget,
  CurrencyCode,
  SmartAlert,
  Transaction,
  UserProfile,
} from './types/finance';
import {
  evaluateSmartAlerts,
  generateSyncedTransactionsForAccount,
  getCurrentMonthKey,
  ParsedCsvRow,
  ParsedSmsTransaction,
} from './utils/financeEngine';
import {
  buildDefaultProfile,
  buildFirestoreStarterPack,
  buildLocalDemoWorkspace,
} from './data/sampleWorkspace';
import { HomeView } from './components/Views/HomeView';
import { BanksView } from './components/Views/BanksView';
import { BudgetsView } from './components/Views/BudgetsView';
import { ReportsView } from './components/Views/ReportsView';
import {
  BudgetEditSheet,
  ConnectBankSheet,
  CsvImportSheet,
  ExpenseSheet,
  NotificationsSheet,
  SettingsSheet,
  SmsSyncSheet,
} from './components/Sheets';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { AuthWelcomeView } from './components/AuthWelcomeView';

type NavTab = 'home' | 'banks' | 'budgets' | 'reports';

const PREVIEW_STORAGE_KEY = 'my_expense_preview_v2';
const THEME_STORAGE_KEY = 'my_expense_theme_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  // Auth & Workspace State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const initialDemo = useMemo(() => buildLocalDemoWorkspace(), []);
  const [previewData, setPreviewData] = useState<{
    profile: UserProfile;
    accounts: BankAccount[];
    budgets: CategoryBudget[];
    transactions: Transaction[];
    alerts: SmartAlert[];
  }>(() => {
    try {
      const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.profile && Array.isArray(parsed.transactions)) {
          return {
            profile: parsed.profile,
            accounts: parsed.accounts || [],
            budgets: parsed.budgets || [],
            transactions: parsed.transactions || [],
            alerts: parsed.alerts || [],
          };
        }
      }
    } catch {
      // fallback to fresh demo
    }
    const seedAlerts = evaluateSmartAlerts({
      profile: initialDemo.profile,
      transactions: initialDemo.transactions,
      budgets: initialDemo.budgets,
      monthKey: getCurrentMonthKey(),
    }).map((c) => ({
      ...c,
      userId: 'demo_preview',
      isRead: false,
      isDismissed: false,
    }));
    return { ...initialDemo, alerts: seedAlerts };
  });

  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudAccounts, setCloudAccounts] = useState<BankAccount[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<CategoryBudget[]>([]);
  const [cloudAlerts, setCloudAlerts] = useState<SmartAlert[]>([]);

  // UI Sheet & Toast States
  const [isSyncing, setIsSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [connectBankOpen, setConnectBankOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [smsSyncOpen, setSmsSyncOpen] = useState(false);
  const [budgetSheetState, setBudgetSheetState] = useState<{
    open: boolean;
    mode: 'overall' | 'category';
    budget?: CategoryBudget | null;
  }>({ open: false, mode: 'overall', budget: null });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Handle PWA Home Screen shortcut launch actions (?action=log | ?action=sms)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (action === 'log') {
      setEditingTx(null);
      setExpenseSheetOpen(true);
    } else if (action === 'sms') {
      setSmsSyncOpen(true);
    }
  }, []);

  // Apply light / dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist local preview workspace
  useEffect(() => {
    if (firebaseUser) return;
    try {
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(previewData));
    } catch {
      // ignore
    }
  }, [previewData, firebaseUser]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      if (!u) {
        setProfileReady(false);
        setCloudProfile(null);
        setCloudAccounts([]);
        setCloudTransactions([]);
        setCloudBudgets([]);
        setCloudAlerts([]);
      }
    });
    return unsub;
  }, []);

  // Ensure UserProfile exists in Firestore on sign-in
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    let cancelled = false;

    const ensureProfile = async () => {
      const path = `users/${uid}`;
      try {
        const ref = doc(db, 'users', uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const def = buildDefaultProfile(uid, firebaseUser.displayName || 'Friend');
          await setDoc(ref, {
            ...def,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (!cancelled) setCloudProfile(def);
        } else {
          if (!cancelled) setCloudProfile(snap.data() as UserProfile);
        }
        if (!cancelled) setProfileReady(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    };

    ensureProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Attach Firestore live listeners once authenticated & profile exists
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !profileReady) return;
    const uid = firebaseUser.uid;

    const profileUnsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setCloudProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );

    const accPath = `users/${uid}/bankAccounts`;
    const accUnsub = onSnapshot(
      query(collection(db, accPath), where('userId', '==', uid), limit(30)),
      (snap) => {
        setCloudAccounts(
          snap.docs.map((d) => ({ ...(d.data() as Omit<BankAccount, 'id'>), id: d.id })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, accPath),
    );

    const txPath = `users/${uid}/transactions`;
    const txUnsub = onSnapshot(
      query(collection(db, txPath), where('userId', '==', uid), limit(250)),
      (snap) => {
        setCloudTransactions(
          snap.docs.map((d) => ({ ...(d.data() as Omit<Transaction, 'id'>), id: d.id })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, txPath),
    );

    const budPath = `users/${uid}/budgets`;
    const budUnsub = onSnapshot(
      query(collection(db, budPath), where('userId', '==', uid), limit(50)),
      (snap) => {
        setCloudBudgets(
          snap.docs.map((d) => ({ ...(d.data() as Omit<CategoryBudget, 'id'>), id: d.id })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, budPath),
    );

    const alertPath = `users/${uid}/alerts`;
    const alertUnsub = onSnapshot(
      query(collection(db, alertPath), where('userId', '==', uid), limit(60)),
      (snap) => {
        setCloudAlerts(
          snap.docs.map((d) => ({ ...(d.data() as Omit<SmartAlert, 'id'>), id: d.id })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, alertPath),
    );

    return () => {
      profileUnsub();
      accUnsub();
      txUnsub();
      budUnsub();
      alertUnsub();
    };
  }, [authReady, firebaseUser, profileReady]);

  const isCloudSignedIn = Boolean(firebaseUser);
  const activeProfile = isCloudSignedIn
    ? cloudProfile || buildDefaultProfile(firebaseUser!.uid, firebaseUser!.displayName || 'Friend')
    : previewData.profile;
  const activeAccounts = isCloudSignedIn ? cloudAccounts : previewData.accounts;
  const activeTransactions = isCloudSignedIn ? cloudTransactions : previewData.transactions;
  const activeBudgets = isCloudSignedIn ? cloudBudgets : previewData.budgets;
  const activeAlerts = isCloudSignedIn ? cloudAlerts : previewData.alerts;

  const unreadAlertCount = useMemo(
    () => activeAlerts.filter((a) => !a.isDismissed && !a.isRead).length,
    [activeAlerts],
  );

  // Sync Smart Alerts after any state mutation
  const syncSmartAlerts = useCallback(
    async (
      nextProfile: UserProfile,
      nextTransactions: Transaction[],
      nextBudgets: CategoryBudget[],
      existingAlerts: SmartAlert[],
    ) => {
      const monthKey = getCurrentMonthKey();
      const candidates = evaluateSmartAlerts({
        profile: nextProfile,
        transactions: nextTransactions,
        budgets: nextBudgets,
        monthKey,
      });

      const existingByDedupe = new Map<string, SmartAlert>();
      for (const a of existingAlerts) existingByDedupe.set(a.dedupeKey, a);

      if (!isCloudSignedIn) {
        const merged = [...existingAlerts];
        for (const c of candidates) {
          if (!existingByDedupe.has(c.dedupeKey)) {
            merged.unshift({
              ...c,
              userId: 'demo_preview',
              isRead: false,
              isDismissed: false,
            });
          }
        }
        setPreviewData((prev) => ({ ...prev, alerts: merged }));
        return;
      }

      const uid = firebaseUser!.uid;
      for (const c of candidates) {
        if (existingByDedupe.has(c.dedupeKey)) continue;
        const alertId = sanitizeId(c.id);
        const path = `users/${uid}/alerts/${alertId}`;
        try {
          await setDoc(doc(db, 'users', uid, 'alerts', alertId), {
            userId: uid,
            title: c.title.slice(0, 100),
            message: c.message.slice(0, 240),
            severity: c.severity,
            category: c.category.slice(0, 32),
            monthKey: c.monthKey,
            dedupeKey: c.dedupeKey.slice(0, 80),
            isRead: false,
            isDismissed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      }
    },
    [isCloudSignedIn, firebaseUser],
  );

  // Auth Handlers
  const handleSignInGoogle = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setDemoMode(false);
      showToast('Signed in with Google');
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.',
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in popup was closed before completing. Tap Continue with Google to try again.');
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to sign in with Google right now.';
        setAuthError(msg);
      }
      showToast('Sign-in was not completed');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDemoMode(false);
    showToast('Signed out');
  };

  // Seed <= 10 docs for authenticated users who want instant sample data
  const handleSeedStarterPack = async () => {
    if (!firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const pack = buildFirestoreStarterPack(uid);
    const batch = writeBatch(db);

    for (const acc of pack.accounts) {
      const { id, ...rest } = acc;
      batch.set(doc(db, 'users', uid, 'bankAccounts', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const bud of pack.budgets) {
      const { id, ...rest } = bud;
      batch.set(doc(db, 'users', uid, 'budgets', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const tx of pack.transactions) {
      const { id, ...rest } = tx;
      batch.set(doc(db, 'users', uid, 'transactions', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      await syncSmartAlerts(activeProfile, pack.transactions, pack.budgets, activeAlerts);
      showToast('Starter accounts, budgets & transactions loaded');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  };

  // Save / Edit / Delete Transaction
  const handleSaveTransaction = async (
    payload: Omit<Transaction, 'id' | 'userId'>,
    existingId?: string,
  ) => {
    if (!isCloudSignedIn) {
      const id = existingId || `tx_${Date.now()}`;
      const newTx: Transaction = { ...payload, id, userId: 'demo_preview' };
      const nextTransactions = existingId
        ? previewData.transactions.map((t) => (t.id === existingId ? newTx : t))
        : [newTx, ...previewData.transactions];

      // Adjust account balance if creating a new transaction
      let nextAccounts = previewData.accounts;
      if (!existingId && payload.accountId !== 'manual_cash') {
        const delta = payload.type === 'income' ? payload.amount : -payload.amount;
        nextAccounts = previewData.accounts.map((a) =>
          a.id === payload.accountId
            ? { ...a, balance: Math.round((a.balance + delta) * 100) / 100 }
            : a,
        );
      }

      setPreviewData((prev) => ({
        ...prev,
        accounts: nextAccounts,
        transactions: nextTransactions,
      }));
      await syncSmartAlerts(
        previewData.profile,
        nextTransactions,
        previewData.budgets,
        previewData.alerts,
      );
      showToast(existingId ? 'Transaction updated' : 'Transaction added');
      return;
    }

    const uid = firebaseUser!.uid;
    const txId = existingId ? sanitizeId(existingId) : `tx_${Date.now()}`;
    const path = `users/${uid}/transactions/${txId}`;
    try {
      if (existingId) {
        await updateDoc(doc(db, 'users', uid, 'transactions', txId), {
          merchant: payload.merchant,
          amount: payload.amount,
          type: payload.type,
          category: payload.category,
          date: payload.date,
          monthKey: payload.monthKey,
          note: payload.note,
          accountId: payload.accountId,
          isRecurring: payload.isRecurring,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', uid, 'transactions', txId), {
          userId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const nextTxList = existingId
        ? activeTransactions.map((t) =>
            t.id === txId ? { ...payload, id: txId, userId: uid } : t,
          )
        : [{ ...payload, id: txId, userId: uid }, ...activeTransactions];
      await syncSmartAlerts(activeProfile, nextTxList, activeBudgets, activeAlerts);
      showToast(existingId ? 'Transaction updated' : 'Transaction saved');
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleDeleteTransaction = async (txId: string) => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
      }));
      showToast('Transaction deleted');
      return;
    }

    const uid = firebaseUser!.uid;
    const path = `users/${uid}/transactions/${txId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
      showToast('Transaction deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Bank Account Connect / Sync / Toggle / Delete
  const handleConnectBank = async (accPayload: Omit<BankAccount, 'id' | 'userId'>) => {
    const id = `acc_${accPayload.institutionCode}_${Date.now()}`;
    const accountObj: BankAccount = {
      ...accPayload,
      id,
      userId: isCloudSignedIn ? firebaseUser!.uid : 'demo_preview',
    };

    const initialSyncedTx = accPayload.autoSync
      ? generateSyncedTransactionsForAccount(accountObj, accountObj.userId, 2)
      : [];

    if (!isCloudSignedIn) {
      const txWithIds = initialSyncedTx.map((t, i) => ({
        ...t,
        id: `tx_sync_${Date.now()}_${i}`,
      }));
      const nextTransactions = [...txWithIds, ...previewData.transactions];
      setPreviewData((prev) => ({
        ...prev,
        accounts: [accountObj, ...prev.accounts],
        transactions: nextTransactions,
      }));
      await syncSmartAlerts(
        previewData.profile,
        nextTransactions,
        previewData.budgets,
        previewData.alerts,
      );
      showToast(
        accPayload.autoSync
          ? `Connected ${accPayload.institutionName} & synced ${txWithIds.length} transactions`
          : `Connected ${accPayload.institutionName}`,
      );
      return;
    }

    const uid = firebaseUser!.uid;
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'bankAccounts', id), {
      userId: uid,
      institutionName: accPayload.institutionName,
      institutionCode: accPayload.institutionCode,
      accountName: accPayload.accountName,
      accountType: accPayload.accountType,
      mask: accPayload.mask,
      balance: accPayload.balance,
      autoSync: accPayload.autoSync,
      syncStatus: accPayload.syncStatus,
      lastSyncedAt: accPayload.lastSyncedAt,
      accentColor: accPayload.accentColor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const addedTx: Transaction[] = [];
    initialSyncedTx.forEach((t, idx) => {
      const txId = `tx_sync_${Date.now()}_${idx}`;
      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        ...t,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedTx.push({ ...t, id: txId, userId: uid });
    });

    try {
      await batch.commit();
      await syncSmartAlerts(
        activeProfile,
        [...addedTx, ...activeTransactions],
        activeBudgets,
        activeAlerts,
      );
      showToast(`Connected ${accPayload.institutionName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/bankAccounts/${id}`);
    }
  };

  const handleSyncAccount = async (account: BankAccount) => {
    setIsSyncing(true);
    try {
      await new Promise((r) => setTimeout(r, 450));
      const uid = isCloudSignedIn ? firebaseUser!.uid : 'demo_preview';
      const newRows = generateSyncedTransactionsForAccount(account, uid, 2);
      const spentDelta = newRows.reduce((s, r) => s + r.amount, 0);
      const nextBalance = Math.round((account.balance - spentDelta) * 100) / 100;
      const nowIso = new Date().toISOString();

      if (!isCloudSignedIn) {
        const txWithIds = newRows.map((t, i) => ({
          ...t,
          id: `tx_sync_${Date.now()}_${i}`,
        }));
        const nextTransactions = [...txWithIds, ...previewData.transactions];
        const nextAccounts = previewData.accounts.map((a) =>
          a.id === account.id
            ? { ...a, balance: nextBalance, syncStatus: 'synced' as const, lastSyncedAt: nowIso }
            : a,
        );
        setPreviewData((prev) => ({
          ...prev,
          accounts: nextAccounts,
          transactions: nextTransactions,
        }));
        await syncSmartAlerts(
          previewData.profile,
          nextTransactions,
          previewData.budgets,
          previewData.alerts,
        );
        showToast(`Synced ${txWithIds.length} new expenses from ${account.institutionName}`);
        return;
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'users', uid, 'bankAccounts', account.id), {
        balance: nextBalance,
        syncStatus: 'synced',
        lastSyncedAt: nowIso,
        updatedAt: serverTimestamp(),
      });

      const addedTx: Transaction[] = [];
      newRows.forEach((t, idx) => {
        const txId = `tx_sync_${Date.now()}_${idx}`;
        batch.set(doc(db, 'users', uid, 'transactions', txId), {
          ...t,
          userId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedTx.push({ ...t, id: txId, userId: uid });
      });

      await batch.commit();
      await syncSmartAlerts(
        activeProfile,
        [...addedTx, ...activeTransactions],
        activeBudgets,
        activeAlerts,
      );
      showToast(`Synced ${addedTx.length} new expenses from ${account.institutionName}`);
    } catch (err) {
      if (isCloudSignedIn) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `users/${firebaseUser!.uid}/bankAccounts/${account.id}`,
        );
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncAll = async () => {
    const targets = activeAccounts.filter((a) => a.autoSync);
    const list = targets.length > 0 ? targets : activeAccounts.slice(0, 1);
    if (list.length === 0) {
      setActiveTab('banks');
      setConnectBankOpen(true);
      return;
    }
    setIsSyncing(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      const uid = isCloudSignedIn ? firebaseUser!.uid : 'demo_preview';
      const nowIso = new Date().toISOString();
      const allAdded: Transaction[] = [];
      const balanceUpdates = new Map<string, number>();

      list.forEach((acc, accIdx) => {
        const rows = generateSyncedTransactionsForAccount(acc, uid, 1);
        const delta = rows.reduce((s, r) => s + r.amount, 0);
        balanceUpdates.set(acc.id, Math.round((acc.balance - delta) * 100) / 100);
        rows.forEach((r, idx) => {
          allAdded.push({
            ...r,
            id: `tx_sync_${Date.now()}_${accIdx}_${idx}`,
          });
        });
      });

      if (!isCloudSignedIn) {
        const nextTransactions = [...allAdded, ...previewData.transactions];
        const nextAccounts = previewData.accounts.map((a) =>
          balanceUpdates.has(a.id)
            ? {
                ...a,
                balance: balanceUpdates.get(a.id)!,
                syncStatus: 'synced' as const,
                lastSyncedAt: nowIso,
              }
            : a,
        );
        setPreviewData((prev) => ({
          ...prev,
          accounts: nextAccounts,
          transactions: nextTransactions,
        }));
        await syncSmartAlerts(
          previewData.profile,
          nextTransactions,
          previewData.budgets,
          previewData.alerts,
        );
        showToast(`Synced ${allAdded.length} transactions across ${list.length} account(s)`);
        return;
      }

      const batch = writeBatch(db);
      for (const acc of list) {
        batch.update(doc(db, 'users', uid, 'bankAccounts', acc.id), {
          balance: balanceUpdates.get(acc.id)!,
          syncStatus: 'synced',
          lastSyncedAt: nowIso,
          updatedAt: serverTimestamp(),
        });
      }
      for (const tx of allAdded) {
        const { id, ...rest } = tx;
        batch.set(doc(db, 'users', uid, 'transactions', id), {
          ...rest,
          userId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await syncSmartAlerts(
        activeProfile,
        [...allAdded, ...activeTransactions],
        activeBudgets,
        activeAlerts,
      );
      showToast(`Synced ${allAdded.length} transactions across ${list.length} account(s)`);
    } catch (err) {
      if (isCloudSignedIn) {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser!.uid}/bankAccounts`);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleAutoSync = async (account: BankAccount) => {
    const nextAuto = !account.autoSync;
    const nextStatus = nextAuto ? 'synced' : 'paused';
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === account.id ? { ...a, autoSync: nextAuto, syncStatus: nextStatus } : a,
        ),
      }));
      return;
    }

    const uid = firebaseUser!.uid;
    try {
      await updateDoc(doc(db, 'users', uid, 'bankAccounts', account.id), {
        autoSync: nextAuto,
        syncStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `users/${uid}/bankAccounts/${account.id}`,
      );
    }
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== accountId),
      }));
      showToast('Bank account unlinked');
      return;
    }
    const uid = firebaseUser!.uid;
    try {
      await deleteDoc(doc(db, 'users', uid, 'bankAccounts', accountId));
      showToast('Bank account unlinked');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/bankAccounts/${accountId}`);
    }
  };

  // CSV Import Handler
  const handleImportCsvRows = async (accountId: string, rows: ParsedCsvRow[]) => {
    const uid = isCloudSignedIn ? firebaseUser!.uid : 'demo_preview';
    const imported: Transaction[] = rows.map((r, idx) => ({
      id: `tx_csv_${Date.now()}_${idx}`,
      userId: uid,
      accountId: accountId || 'manual_cash',
      merchant: r.merchant,
      amount: r.amount,
      type: r.type,
      category: r.category,
      date: r.date,
      monthKey: r.date.slice(0, 7),
      note: r.note,
      source: 'csv_import',
      isRecurring: r.isRecurring,
    }));

    if (!isCloudSignedIn) {
      const nextTransactions = [...imported, ...previewData.transactions];
      setPreviewData((prev) => ({
        ...prev,
        transactions: nextTransactions,
      }));
      await syncSmartAlerts(
        previewData.profile,
        nextTransactions,
        previewData.budgets,
        previewData.alerts,
      );
      showToast(`Imported ${imported.length} transactions from CSV`);
      return;
    }

    const batch = writeBatch(db);
    for (const tx of imported) {
      const { id, ...rest } = tx;
      batch.set(doc(db, 'users', uid, 'transactions', id), {
        ...rest,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      await syncSmartAlerts(
        activeProfile,
        [...imported, ...activeTransactions],
        activeBudgets,
        activeAlerts,
      );
      showToast(`Imported ${imported.length} transactions from CSV`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions`);
    }
  };

  // SMS Alert Sync Handler (parses transactions + updates matched account balance)
  const handleImportSmsRows = async (
    fallbackAccountId: string,
    items: ParsedSmsTransaction[],
  ) => {
    const uid = isCloudSignedIn ? firebaseUser!.uid : 'demo_preview';
    const nowIso = new Date().toISOString();

    const imported: Transaction[] = items.map((item, idx) => ({
      id: `tx_sms_${Date.now()}_${idx}`,
      userId: uid,
      accountId: item.matchedAccountId || fallbackAccountId || 'manual_cash',
      merchant: item.merchant,
      amount: item.amount,
      type: item.type,
      category: item.category,
      date: item.date,
      monthKey: item.date.slice(0, 7),
      note: item.note,
      source: 'sms_alert',
      isRecurring: item.isRecurring,
    }));

    // Collect latest balance update per matched bank account
    const balanceByAccount = new Map<string, number>();
    for (const item of items) {
      const targetId = item.matchedAccountId || fallbackAccountId;
      if (
        item.detectedBalance !== null &&
        targetId &&
        targetId !== 'manual_cash' &&
        activeAccounts.some((a) => a.id === targetId)
      ) {
        balanceByAccount.set(targetId, item.detectedBalance);
      }
    }

    if (!isCloudSignedIn) {
      const nextTransactions = [...imported, ...previewData.transactions];
      const nextAccounts = previewData.accounts.map((a) =>
        balanceByAccount.has(a.id)
          ? {
              ...a,
              balance: balanceByAccount.get(a.id)!,
              syncStatus: 'synced' as const,
              lastSyncedAt: nowIso,
            }
          : a,
      );
      setPreviewData((prev) => ({
        ...prev,
        accounts: nextAccounts,
        transactions: nextTransactions,
      }));
      await syncSmartAlerts(
        previewData.profile,
        nextTransactions,
        previewData.budgets,
        previewData.alerts,
      );
      showToast(
        balanceByAccount.size > 0
          ? `Synced ${imported.length} SMS transaction(s) & updated balance`
          : `Synced ${imported.length} SMS transaction(s)`,
      );
      return;
    }

    const batch = writeBatch(db);
    for (const tx of imported) {
      const { id, ...rest } = tx;
      batch.set(doc(db, 'users', uid, 'transactions', id), {
        ...rest,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const [accountId, newBal] of balanceByAccount.entries()) {
      batch.update(doc(db, 'users', uid, 'bankAccounts', accountId), {
        balance: newBal,
        syncStatus: 'synced',
        lastSyncedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      await syncSmartAlerts(
        activeProfile,
        [...imported, ...activeTransactions],
        activeBudgets,
        activeAlerts,
      );
      showToast(
        balanceByAccount.size > 0
          ? `Synced ${imported.length} SMS transaction(s) & updated balance`
          : `Synced ${imported.length} SMS transaction(s)`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/transactions`);
    }
  };

  // Budget Limit Handlers
  const handleSaveOverallBudget = async (limitAmount: number) => {
    const nextProfile = { ...activeProfile, monthlyBudgetLimit: limitAmount };
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({ ...prev, profile: nextProfile }));
      await syncSmartAlerts(
        nextProfile,
        previewData.transactions,
        previewData.budgets,
        previewData.alerts,
      );
      showToast('Monthly budget limit updated');
      return;
    }

    const uid = firebaseUser!.uid;
    try {
      await updateDoc(doc(db, 'users', uid), {
        monthlyBudgetLimit: limitAmount,
        updatedAt: serverTimestamp(),
      });
      await syncSmartAlerts(nextProfile, activeTransactions, activeBudgets, activeAlerts);
      showToast('Monthly budget limit updated');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleSaveCategoryBudget = async (
    category: BudgetableCategory,
    limitAmount: number,
    warnAtPct: number,
  ) => {
    const monthKey = getCurrentMonthKey();
    const uid = isCloudSignedIn ? firebaseUser!.uid : 'demo_preview';
    const budgetId = `bud_${category}_${monthKey}`;
    const existing = activeBudgets.find(
      (b) => b.category === category && b.monthKey === monthKey,
    );
    const targetId = existing?.id || budgetId;

    const newBudget: CategoryBudget = {
      id: targetId,
      userId: uid,
      category,
      monthKey,
      limitAmount,
      warnAtPct,
    };

    const nextBudgets = existing
      ? activeBudgets.map((b) => (b.id === targetId ? newBudget : b))
      : [...activeBudgets, newBudget];

    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({ ...prev, budgets: nextBudgets }));
      await syncSmartAlerts(
        previewData.profile,
        previewData.transactions,
        nextBudgets,
        previewData.alerts,
      );
      showToast('Category limit saved');
      return;
    }

    try {
      if (existing) {
        await updateDoc(doc(db, 'users', uid, 'budgets', targetId), {
          limitAmount,
          warnAtPct,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', uid, 'budgets', targetId), {
          userId: uid,
          category,
          monthKey,
          limitAmount,
          warnAtPct,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await syncSmartAlerts(activeProfile, activeTransactions, nextBudgets, activeAlerts);
      showToast('Category limit saved');
    } catch (err) {
      handleFirestoreError(
        err,
        existing ? OperationType.UPDATE : OperationType.CREATE,
        `users/${uid}/budgets/${targetId}`,
      );
    }
  };

  const handleDeleteCategoryBudget = async (budgetId: string) => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== budgetId),
      }));
      showToast('Category budget removed');
      return;
    }
    const uid = firebaseUser!.uid;
    try {
      await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
      showToast('Category budget removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/budgets/${budgetId}`);
    }
  };

  // Alert Handlers
  const handleMarkAlertRead = async (alertId: string) => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, isRead: true } : a)),
      }));
      return;
    }
    const uid = firebaseUser!.uid;
    try {
      await updateDoc(doc(db, 'users', uid, 'alerts', alertId), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/alerts/${alertId}`);
    }
  };

  const handleDismissAlert = async (alertId: string) => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, isDismissed: true } : a)),
      }));
      return;
    }
    const uid = firebaseUser!.uid;
    try {
      await updateDoc(doc(db, 'users', uid, 'alerts', alertId), {
        isDismissed: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/alerts/${alertId}`);
    }
  };

  const handleMarkAllAlertsRead = async () => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => ({ ...a, isRead: true })),
      }));
      return;
    }
    const uid = firebaseUser!.uid;
    const unread = activeAlerts.filter((a) => !a.isRead && !a.isDismissed);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const a of unread) {
      batch.update(doc(db, 'users', uid, 'alerts', a.id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/alerts`);
    }
  };

  const handleUpdateAlertRules = async (patch: {
    alertThresholdPct: number;
    dailyPaceAlertEnabled: boolean;
    largeExpenseThreshold: number;
  }) => {
    const nextProfile = { ...activeProfile, ...patch };
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({ ...prev, profile: nextProfile }));
      await syncSmartAlerts(
        nextProfile,
        previewData.transactions,
        previewData.budgets,
        previewData.alerts,
      );
      showToast('Smart alert rules saved');
      return;
    }
    const uid = firebaseUser!.uid;
    try {
      await updateDoc(doc(db, 'users', uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      await syncSmartAlerts(nextProfile, activeTransactions, activeBudgets, activeAlerts);
      showToast('Smart alert rules saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleChangeCurrency = async (currency: CurrencyCode) => {
    if (!isCloudSignedIn) {
      setPreviewData((prev) => ({
        ...prev,
        profile: { ...prev.profile, currency },
      }));
      showToast(`Currency updated to ${currency}`);
      return;
    }
    const uid = firebaseUser!.uid;
    try {
      await updateDoc(doc(db, 'users', uid), {
        currency,
        updatedAt: serverTimestamp(),
      });
      showToast(`Currency updated to ${currency}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Today', icon: <Home className="w-[22px] h-[22px]" /> },
    { id: 'banks', label: 'Banks', icon: <Landmark className="w-[22px] h-[22px]" /> },
    { id: 'budgets', label: 'Budgets', icon: <Target className="w-[22px] h-[22px]" /> },
    { id: 'reports', label: 'Reports', icon: <PieChart className="w-[22px] h-[22px]" /> },
  ];

  if (!authReady || (firebaseUser && !profileReady)) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center px-6">
        <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white text-xl font-display font-bold flex items-center justify-center mb-4">
          M
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Loading My Expense...
        </p>
      </div>
    );
  }

  if (!firebaseUser && !demoMode) {
    return (
      <>
        <AuthWelcomeView
          theme={theme}
          signingIn={signingIn}
          authError={authError}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onSignInGoogle={handleSignInGoogle}
          onEnterDemo={() => setDemoMode(true)}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 md:pb-10">
      {/* Top App Bar (52px mobile, clean 3-zone desktop contract) */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span
              className="w-7 h-7 rounded-xl bg-teal-600 text-white text-sm font-bold flex items-center justify-center"
              aria-hidden="true"
            >
              M
            </span>
            <span>My Expense</span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[40px] px-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-teal-600 text-slate-900 dark:text-slate-100'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Contextual Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={`Smart Notifications (${unreadAlertCount} unread)`}
              className="relative min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadAlertCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadAlertCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Workspace and preferences"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={activeProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setExpenseSheetOpen(true);
              }}
              className="hidden md:inline-flex min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors ml-1"
            >
              <Plus className="w-4 h-4" />
              Log Expense
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5">
        {activeTab === 'home' && (
          <HomeView
            profile={activeProfile}
            accounts={activeAccounts}
            transactions={activeTransactions}
            alerts={activeAlerts}
            isSyncing={isSyncing}
            isCloudSignedIn={isCloudSignedIn}
            onSyncAll={handleSyncAll}
            onOpenAddExpense={() => {
              setEditingTx(null);
              setExpenseSheetOpen(true);
            }}
            onOpenSmsSync={() => setSmsSyncOpen(true)}
            onOpenConnectBank={() => setConnectBankOpen(true)}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setExpenseSheetOpen(true);
            }}
            onOpenBudgetEdit={() =>
              setBudgetSheetState({ open: true, mode: 'overall', budget: null })
            }
            onOpenNotifications={() => setNotificationsOpen(true)}
            onSignInGoogle={handleSignInGoogle}
            onExitDemo={() => setDemoMode(false)}
          />
        )}

        {activeTab === 'banks' && (
          <BanksView
            accounts={activeAccounts}
            currency={activeProfile.currency}
            isSyncing={isSyncing}
            onSyncAccount={handleSyncAccount}
            onSyncAll={handleSyncAll}
            onToggleAutoSync={handleToggleAutoSync}
            onDeleteAccount={handleDeleteAccount}
            onOpenConnectBank={() => setConnectBankOpen(true)}
            onOpenCsvImport={() => setCsvImportOpen(true)}
            onOpenSmsSync={() => setSmsSyncOpen(true)}
          />
        )}

        {activeTab === 'budgets' && (
          <BudgetsView
            profile={activeProfile}
            budgets={activeBudgets}
            transactions={activeTransactions}
            unreadAlertCount={unreadAlertCount}
            onEditOverallBudget={() =>
              setBudgetSheetState({ open: true, mode: 'overall', budget: null })
            }
            onAddCategoryBudget={() =>
              setBudgetSheetState({ open: true, mode: 'category', budget: null })
            }
            onEditCategoryBudget={(b) =>
              setBudgetSheetState({ open: true, mode: 'category', budget: b })
            }
            onOpenNotifications={() => setNotificationsOpen(true)}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView profile={activeProfile} transactions={activeTransactions} />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (64px height, thumb-zone friendly) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 items-center"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${
                active
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {item.icon}
              <span className="text-[11px] font-medium tracking-tight mt-1">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Toast Feedback Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Interactive Bottom Sheets / Drawers */}
      <ExpenseSheet
        open={expenseSheetOpen}
        onClose={() => {
          setExpenseSheetOpen(false);
          setEditingTx(null);
        }}
        initialTx={editingTx}
        accounts={activeAccounts}
        currency={activeProfile.currency}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      <ConnectBankSheet
        open={connectBankOpen}
        onClose={() => setConnectBankOpen(false)}
        currency={activeProfile.currency}
        onConnect={handleConnectBank}
      />

      <CsvImportSheet
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
        accounts={activeAccounts}
        currency={activeProfile.currency}
        onImportRows={handleImportCsvRows}
      />

      <SmsSyncSheet
        open={smsSyncOpen}
        onClose={() => setSmsSyncOpen(false)}
        accounts={activeAccounts}
        currency={activeProfile.currency}
        onImportSms={handleImportSmsRows}
      />

      <BudgetEditSheet
        open={budgetSheetState.open}
        onClose={() => setBudgetSheetState((s) => ({ ...s, open: false }))}
        mode={budgetSheetState.mode}
        existingBudget={budgetSheetState.budget}
        monthlyLimit={activeProfile.monthlyBudgetLimit}
        currency={activeProfile.currency}
        onSaveOverall={handleSaveOverallBudget}
        onSaveCategory={handleSaveCategoryBudget}
        onDeleteCategory={handleDeleteCategoryBudget}
      />

      <NotificationsSheet
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        alerts={activeAlerts}
        profile={activeProfile}
        onMarkRead={handleMarkAlertRead}
        onDismiss={handleDismissAlert}
        onMarkAllRead={handleMarkAllAlertsRead}
        onUpdateAlertRules={handleUpdateAlertRules}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        userEmail={firebaseUser?.email || null}
        userPhotoUrl={firebaseUser?.photoURL || null}
        isCloudSignedIn={isCloudSignedIn}
        profile={activeProfile}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onChangeCurrency={handleChangeCurrency}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSeedStarterPack={handleSeedStarterPack}
        canSeedStarter={
          isCloudSignedIn && activeTransactions.length === 0 && activeAccounts.length === 0
        }
      />

      <OfflineIndicator />
    </div>
  );
}
