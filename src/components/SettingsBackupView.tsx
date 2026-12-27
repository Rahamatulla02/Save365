import { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  LogOut,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ParsedBackup, Save365State, SavingsSummary } from '../types';
import { formatINR, parseBackupJson } from '../utils/savings';
import { exportStateAsJsonFile } from '../utils/storage';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SettingsBackupViewProps {
  state: Save365State;
  summary: SavingsSummary;
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  syncing: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onImportState: (backup: Save365State, mode: 'replace' | 'merge') => void;
  onResetAll: () => void;
}

export function SettingsBackupView({
  state,
  summary,
  user,
  authReady,
  signingIn,
  syncing,
  authError,
  onSignIn,
  onSignOut,
  onImportState,
  onResetAll,
}: SettingsBackupViewProps) {

  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pendingRestore, setPendingRestore] = useState<ParsedBackup | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);


  const handleExportDownload = () => {
    const filename = exportStateAsJsonFile(state);
    setBackupMessage({
      type: 'success',
      text: `Backup downloaded as ${filename}. Keep it safe for switching phones.`,
    });
  };

  const handleCopyJson = async () => {
    try {
      const json = JSON.stringify({ app: 'Save365', ...state }, null, 2);
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setBackupMessage({
        type: 'error',
        text: 'Clipboard access was blocked. Use Download JSON instead.',
      });
    }
  };

  const processImportRaw = (raw: string) => {
    const result = parseBackupJson(raw);
    if (!result.ok) {
      setPendingRestore(null);
      setBackupMessage({ type: 'error', text: result.error });
      return;
    }
    setBackupMessage(null);
    setPendingRestore(result.data);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processImportRaw(reader.result);
      }
    };
    reader.onerror = () => {
      setBackupMessage({
        type: 'error',
        text: 'Could not read the selected file.',
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApplyRestore = (mode: 'replace' | 'merge') => {
    if (!pendingRestore) return;
    onImportState(pendingRestore.state, mode);
    setBackupMessage({
      type: 'success',
      text:
        mode === 'replace'
          ? `Restored ${pendingRestore.paidCount} paid tiles (${formatINR(pendingRestore.totalSaved)}).`
          : `Merged backup progress (${pendingRestore.paidCount} tiles in file).`,
    });
    setPendingRestore(null);
    setShowPasteBox(false);
    setPasteText('');
  };

  return (
    <div className="space-y-5">
      {/* 1. Google Account & Cloud Streak Sync */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Google Account & Streak Sync</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              {user
                ? 'Your streak, best streak, and paid tiles are synced securely to your Google account.'
                : 'Sign in with Google to save your streak and restore your progress on any phone or browser.'}
            </p>
          </div>
          <Cloud className={`w-5 h-5 shrink-0 ${user ? 'text-brand' : 'text-ink-muted'}`} />
        </div>

        {authReady && (
          <div className="mt-4">
            {user ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-hairline">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Google profile'}
                      className="w-10 h-10 rounded-full object-cover border border-hairline shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-brand-soft text-brand text-sm font-bold flex items-center justify-center shrink-0"
                    >
                      {(user.displayName || user.email || 'S').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {user.displayName || 'Google Account'}
                    </p>
                    <p className="text-xs text-ink-muted truncate">
                      {user.email}
                      {syncing ? ' · Syncing…' : ' · Synced'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[40px] px-3.5 rounded-xl border border-hairline text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <GoogleSignInButton
                  onClick={onSignIn}
                  loading={signingIn}
                  fullWidth
                />
                {authError && (
                  <p role="alert" className="text-xs text-red-600">
                    {authError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Backup & Restore (JSON) */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Backup & Restore</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              {user
                ? 'Your progress is backed up to Google. You can also export or import a local JSON copy anytime.'
                : 'Export a local JSON backup anytime if you prefer not to sign in with Google.'}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-ink-muted tabular-nums">
          Current snapshot: {summary.paidCount} paid · {formatINR(summary.totalSaved)} saved · Best streak {summary.bestStreak} {summary.bestStreak === 1 ? 'day' : 'days'}
        </p>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportDownload}
            className="min-h-[44px] px-4 rounded-xl bg-ink text-white text-sm font-medium hover:bg-ink/90 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Download className="w-4 h-4" />
            Export JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border border-hairline bg-surface text-ink text-sm font-medium hover:bg-surface-subtle transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Upload className="w-4 h-4" />
            Import JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Import Save365 JSON backup file"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
          <button
            type="button"
            onClick={handleCopyJson}
            className="min-h-[36px] text-ink-secondary hover:text-ink font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedJson ? (
              <>
                <Check className="w-3.5 h-3.5 text-brand" />
                Backup JSON copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy backup JSON
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPasteBox((prev) => !prev);
              setBackupMessage(null);
            }}
            className="min-h-[36px] text-ink-secondary hover:text-ink font-medium cursor-pointer"
          >
            {showPasteBox ? 'Cancel paste' : 'Paste JSON instead'}
          </button>
        </div>

        {showPasteBox && (
          <div className="mt-3 pt-3 border-t border-hairline space-y-2.5 animate-fade-in">
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='Paste your Save365 backup JSON here...'
              className="w-full p-3 rounded-xl border border-hairline bg-canvas/50 font-mono text-xs text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand"
            />
            <button
              type="button"
              onClick={() => processImportRaw(pasteText)}
              disabled={!pasteText.trim()}
              className="min-h-[40px] px-4 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover disabled:opacity-45 cursor-pointer"
            >
              Validate Backup
            </button>
          </div>
        )}

        {/* Restore Preview & Choice */}
        {pendingRestore && (
          <div className="mt-4 pt-4 border-t border-hairline space-y-3 animate-fade-in">
            <div>
              <p className="text-sm font-semibold text-ink">Ready to restore</p>
              <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                Backup contains {pendingRestore.paidCount} paid tiles ({formatINR(pendingRestore.totalSaved)}).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleApplyRestore('merge')}
                className="min-h-[44px] px-4 rounded-xl border border-brand-border bg-brand-soft text-brand text-xs font-semibold hover:bg-brand-border/40 cursor-pointer"
              >
                Merge With Current
              </button>
              <button
                type="button"
                onClick={() => handleApplyRestore('replace')}
                className="min-h-[44px] px-4 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-hover cursor-pointer"
              >
                Replace All Data
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              className="text-xs text-ink-muted hover:text-ink cursor-pointer"
            >
              Cancel restore
            </button>
          </div>
        )}

        {backupMessage && (
          <p
            role="status"
            className={`mt-3 text-xs font-medium ${
              backupMessage.type === 'error' ? 'text-red-600' : 'text-brand'
            }`}
          >
            {backupMessage.text}
          </p>
        )}
      </section>

      {/* 3. Reset Challenge (two-step inline confirmation) */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">Reset Challenge</h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Clears all paid tiles and resets your streak to zero. Export a backup first if you want a copy.
        </p>

        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="mt-4 min-h-[44px] px-4 rounded-xl border border-hairline text-red-700 hover:bg-red-50 hover:border-red-200 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Progress
          </button>
        ) : (
          <div className="mt-4 pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
            <p className="text-xs font-medium text-red-700">
              Clear all {summary.paidCount} paid tiles? This cannot be undone.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="min-h-[40px] px-3.5 rounded-xl border border-hairline text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmingReset(false);
                  setBackupMessage({
                    type: 'success',
                    text: 'Challenge reset. Ready for day one.',
                  });
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
