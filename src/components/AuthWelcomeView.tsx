import React from 'react';
import {
  BellRing,
  LogIn,
  MessageSquareText,
  Moon,
  PieChart,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react';
import { PWAInstallButton } from './PWAControls';

export const AuthWelcomeView: React.FC<{
  theme: 'light' | 'dark';
  signingIn: boolean;
  authError: string | null;
  onToggleTheme: () => void;
  onSignInGoogle: () => Promise<void>;
  onEnterDemo: () => void;
}> = ({
  theme,
  signingIn,
  authError,
  onToggleTheme,
  onSignInGoogle,
  onEnterDemo,
}) => {
  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span
              className="w-8 h-8 rounded-xl bg-teal-600 text-white text-sm font-display font-bold flex items-center justify-center"
              aria-hidden="true"
            >
              M
            </span>
            <span className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-slate-100">
              My Expense
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Welcome & Sign-In Section */}
      <main className="flex-1 flex items-center py-8 sm:py-12 px-4 sm:px-6">
        <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Primary Sign-In Card */}
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                Personal Finance · Ethiopian Birr (ETB) &amp; Global Currencies
              </p>

              <h1
                className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-3 leading-[1.15]"
                style={{ textWrap: 'balance' }}
              >
                Sign in to save your daily expenses and stay on budget.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-4 leading-relaxed max-w-xl">
                Create your own private workspace in seconds. Log daily cash spending, paste CBE or Telebirr SMS alerts, manage monthly limits, and track spending patterns across devices.
              </p>
            </div>

            <div className="mt-8 space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 leading-relaxed"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={signingIn}
                className="w-full min-h-[52px] px-5 rounded-2xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-slate-800 dark:hover:bg-teal-500 active:scale-[0.99] disabled:opacity-60 transition-all"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>Each account starts clean with private cloud storage</span>
                </span>

                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto whitespace-nowrap"
                >
                  Try interactive demo
                </button>
              </div>
            </div>
          </section>

          {/* Right Column: What You Can Do Inside Your Account */}
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                Built for everyday money tracking
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Your own blank ledger — zero sample clutter once you sign in.
              </p>

              <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="py-3.5 first:pt-0 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Save Daily Expenses in ETB
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Log cash, card, or mobile money purchases in seconds with automatic category sorting.
                    </p>
                  </div>
                </div>

                <div className="py-3.5 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                    <MessageSquareText className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Bank &amp; Telebirr SMS Sync
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Paste transaction SMS alerts from CBE, Telebirr, Dashen, Awash, or Bank of Abyssinia, or upload CSV statements.
                    </p>
                  </div>
                </div>

                <div className="py-3.5 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Monthly Limits &amp; Smart Alerts
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Get notified early when category spending or daily pace approaches your monthly cap.
                    </p>
                  </div>
                </div>

                <div className="py-3.5 last:pb-0 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <PieChart className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Monthly Analytical Reports
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Review category breakdowns, 6-month trends, top merchants, and export CSV summaries.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <PWAInstallButton variant="card" />
          </section>
        </div>
      </main>
    </div>
  );
};
