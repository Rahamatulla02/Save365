import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { ParsedBackup, Save365State, SavingsSummary } from '../types';
import { formatINR, parseBackupJson } from '../utils/savings';
import { exportStateAsJsonFile } from '../utils/storage';
import { parseUpiRecipient, upiIdToPhone } from '../utils/upi';

interface SettingsBackupViewProps {
  state: Save365State;
  summary: SavingsSummary;
  onSaveUpi: (upiId: string, payeeName: string) => void;
  onImportState: (backup: Save365State, mode: 'replace' | 'merge') => void;
  onResetAll: () => void;
}

export function SettingsBackupView({
  state,
  summary,
  onSaveUpi,
  onImportState,
  onResetAll,
}: SettingsBackupViewProps) {
  const [upiInput, setUpiInput] = useState(upiIdToPhone(state.upiId) || state.upiId);
  const [payeeInput, setPayeeInput] = useState(state.payeeName);
  const [upiError, setUpiError] = useState('');
  const [upiSavedToast, setUpiSavedToast] = useState(false);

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

  const handleUpiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = parseUpiRecipient(upiInput);
    if (upiInput.trim() && !cleaned) {
      setUpiError('Enter a valid UPI ID or a 10-digit UPI Number.');
      return;
    }
    setUpiError('');
    onSaveUpi(cleaned, payeeInput.trim() || 'Save365 Vault');
    setUpiSavedToast(true);
    window.setTimeout(() => setUpiSavedToast(false), 2200);
  };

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
    const restoredUpiId = pendingRestore.state.upiId || state.upiId;
    setUpiInput(upiIdToPhone(restoredUpiId) || restoredUpiId);
    setPayeeInput(pendingRestore.state.payeeName || state.payeeName);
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
      {/* Savings recipient */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-semibold text-ink">Savings recipient</h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Use a registered UPI Number or copy the UPI ID from your payment app.
        </p>

        <form onSubmit={handleUpiSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="settings-upi-id"
              className="block text-xs font-medium text-ink-secondary mb-1.5"
            >
              UPI Number or UPI ID
            </label>
            <input
              id="settings-upi-id"
              type="text"
              autoComplete="off"
              value={upiInput}
              onChange={(e) => {
                setUpiInput(e.target.value);
                if (upiError) setUpiError('');
              }}
              placeholder="Mobile number or name@bank"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hairline bg-canvas/50 font-mono text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
            />
          </div>

          <div>
            <label
              htmlFor="settings-payee-name"
              className="block text-xs font-medium text-ink-secondary mb-1.5"
            >
              Payee label (shown in UPI app)
            </label>
            <input
              id="settings-payee-name"
              type="text"
              value={payeeInput}
              onChange={(e) => setPayeeInput(e.target.value)}
              placeholder="Save365 Vault"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hairline bg-canvas/50 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
            />
          </div>

          {upiError && (
            <p className="text-xs text-red-600" role="alert">
              {upiError}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Save UPI Details
            </button>
            {upiSavedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand animate-fade-in">
                <Check className="w-4 h-4" />
                Saved locally
              </span>
            )}
          </div>
        </form>
      </section>

      {/* 2. Backup & Restore (JSON) */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Backup & Restore</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              All progress, streaks, and your savings recipient stay on this device. Export a JSON file before switching phones.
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
                Backup contains {pendingRestore.paidCount} paid tiles ({formatINR(pendingRestore.totalSaved)})
                {pendingRestore.state.upiId ? ` · Recipient: ${upiIdToPhone(pendingRestore.state.upiId) || pendingRestore.state.upiId}` : ''}.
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
