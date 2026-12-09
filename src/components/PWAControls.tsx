import React, { useState } from 'react';
import { Download, MoreVertical, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const ShortcutGuideModal: React.FC<{
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
  isInstallable: boolean;
  onNativeInstall: () => Promise<boolean>;
}> = ({ open, onClose, isIOS, isInstallable, onNativeInstall }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add My Expense to Home Screen"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="My Expense app icon"
              className="w-11 h-11 rounded-2xl shrink-0"
            />
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                Add to Home Screen
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Launch My Expense in one tap like an app
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isInstallable ? (
          <div className="space-y-3 pt-2">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Your browser supports one-tap installation. Add My Expense to your home screen or desktop dock with offline access.
            </p>
            <button
              type="button"
              onClick={async () => {
                const ok = await onNativeInstall();
                if (ok) onClose();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-teal-600 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-teal-500 transition-colors"
            >
              <Download className="w-4 h-4" />
              Install Shortcut Now
            </button>
          </div>
        ) : isIOS ? (
          <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-300 py-2">
            <li className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <Share className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>
                1. Tap the <strong>Share</strong> button at the bottom of Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>
                2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-300 py-2">
            <li className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <MoreVertical className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>
                1. Open your browser menu (<strong>⋮</strong> in Chrome/Android or the address bar install icon on desktop).
              </span>
            </li>
            <li className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>
                2. Select <strong>Add to Home screen</strong> or <strong>Install My Expense</strong>. (If viewing inside an embedded preview, open the app URL in a full browser tab first.)
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Done
        </button>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ variant?: 'header' | 'card' }> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Home Screen Shortcut
            </div>
            <div className="text-xs text-teal-700 dark:text-teal-300">
              Running in installed app mode
            </div>
          </div>
          <Smartphone className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'card') {
    return (
      <>
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Home Screen Shortcut
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Add My Expense icon to your phone or desktop
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 hover:bg-teal-500 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Add Shortcut</span>
          </button>
        </div>

        <ShortcutGuideModal
          open={showGuide}
          onClose={() => setShowGuide(false)}
          isIOS={isIOS}
          isInstallable={isInstallable}
          onNativeInstall={install}
        />
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Add shortcut to home screen"
        className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Add Shortcut</span>
        <span className="sm:hidden">Install</span>
      </button>

      <ShortcutGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onNativeInstall={install}
      />
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-6 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — cached data active</span>
    </div>
  );
};
