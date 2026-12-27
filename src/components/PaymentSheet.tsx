import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Pencil,
  QrCode,
  RotateCcw,
  X,
} from 'lucide-react';
import { PaidTileRecord, UpiAppId } from '../types';
import {
  formatDisplayDate,
  formatDisplayTime,
  formatINR,
  getAppLabel,
} from '../utils/savings';
import {
  UPI_APPS,
  buildStandardUpiUri,
  isAndroidDevice,
  isValidUpiId,
  parseUpiRecipient,
  upiIdToPhone,
  launchUpiPayment,
} from '../utils/upi';

interface PaymentSheetProps {
  amount: number | null;
  paidRecord: PaidTileRecord | null;
  upiId: string;
  payeeName: string;
  preferredApp: UpiAppId | null;
  onClose: () => void;
  onSaveUpiId: (upiId: string, payeeName?: string) => void;
  onMarkPaid: (amount: number, app: PaidTileRecord['app']) => void;
  onMarkUnpaid: (amount: number) => void;
}

export function PaymentSheet({
  amount,
  paidRecord,
  upiId,
  payeeName,
  preferredApp,
  onClose,
  onSaveUpiId,
  onMarkPaid,
  onMarkUnpaid,
}: PaymentSheetProps) {
  const [editingUpi, setEditingUpi] = useState(false);
  const [upiInput, setUpiInput] = useState(upiIdToPhone(upiId) || upiId);
  const [upiError, setUpiError] = useState('');
  const [launchedApp, setLaunchedApp] = useState<UpiAppId | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<'upi' | 'link' | null>(null);
  const [confirmingUndo, setConfirmingUndo] = useState(false);

  const isAndroid = isAndroidDevice();
  const hasValidUpi = isValidUpiId(upiId);

  useEffect(() => {
    setUpiInput(upiIdToPhone(upiId) || upiId);
    setUpiError('');
    setEditingUpi(!upiId);
    setLaunchedApp(null);
    setShowQr(false);
    setConfirmingUndo(false);
    setCopiedKey(null);
  }, [amount, upiId]);

  useEffect(() => {
    if (!amount || !hasValidUpi || !showQr) {
      setQrDataUrl('');
      return;
    }
    const uri = buildStandardUpiUri(upiId, payeeName, amount);
    let active = true;
    QRCode.toDataURL(uri, {
      width: 240,
      margin: 2,
      color: { dark: '#10211B', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [amount, hasValidUpi, payeeName, showQr, upiId]);

  useEffect(() => {
    if (amount === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [amount, onClose]);

  if (amount === null) return null;

  const handleSaveInlineUpi = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = parseUpiRecipient(upiInput);
    if (!cleaned) {
      setUpiError('Enter a valid UPI ID or a 10-digit UPI Number.');
      return;
    }
    setUpiError('');
    onSaveUpiId(cleaned);
    setEditingUpi(false);
  };

  const handleAppClick = (appId: UpiAppId) => {
    if (!hasValidUpi) {
      setEditingUpi(true);
      setUpiError('Save your UPI Number or UPI ID first.');
      return;
    }
    launchUpiPayment(appId, upiId, payeeName, amount);
    setLaunchedApp(appId);
    if (!isAndroid) {
      // On desktop browsers, automatically reveal the scannable QR code so the user can pay from their phone.
      setShowQr(true);
    }
  };

  const handleCopy = async (kind: 'upi' | 'link') => {
    const value =
      kind === 'upi' ? (upiIdToPhone(upiId) || upiId) : buildStandardUpiUri(upiId, payeeName, amount);
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const launchedAppName = launchedApp
    ? UPI_APPS.find((a) => a.id === launchedApp)?.name ?? 'your UPI app'
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-surface shadow-2xl animate-sheet-up pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center" aria-hidden="true">
          <div className="w-10 h-1.5 rounded-full bg-hairline" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-hairline flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-muted">
              {paidRecord ? 'Paid savings tile' : 'Pay savings tile'}
            </p>
            <h2
              id="payment-sheet-title"
              className="mt-0.5 font-mono text-3xl font-semibold text-ink tabular-nums"
            >
              {formatINR(amount)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mt-1 -mr-2 rounded-xl flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            aria-label="Close payment sheet"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* PAID RECEIPT VIEW */}
        {paidRecord ? (
          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-soft flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-brand" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Marked as paid
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                  {formatDisplayDate(paidRecord.paidAt)}
                  {formatDisplayTime(paidRecord.paidAt)
                    ? ` · ${formatDisplayTime(paidRecord.paidAt)}`
                    : ''}
                  {' · '}
                  {getAppLabel(paidRecord.app)}
                </p>
              </div>
            </div>

            {upiId && (
              <div className="pt-4 border-t border-hairline flex items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">Savings recipient</span>
                <span className="font-mono text-xs font-medium text-ink truncate">
                  {upiIdToPhone(upiId) || upiId}
                </span>
              </div>
            )}

            <div className="pt-4 border-t border-hairline">
              {!confirmingUndo ? (
                <button
                  type="button"
                  onClick={() => setConfirmingUndo(true)}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-hairline text-ink-secondary hover:text-ink hover:bg-surface-subtle text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Mark as Unpaid
                </button>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-ink-secondary text-center">
                    Remove {formatINR(amount)} from your saved total?
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmingUndo(false)}
                      className="min-h-[44px] rounded-xl border border-hairline text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
                    >
                      Keep Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onMarkUnpaid(amount);
                        onClose();
                      }}
                      className="min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer"
                    >
                      Confirm Undo
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* UNPAID PAYMENT FLOW */
          <div className="p-5 sm:p-6 space-y-5">
            {/* Savings recipient */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="inline-upi-input"
                  className="text-xs font-medium text-ink-secondary"
                >
                  UPI Number or UPI ID
                </label>
                {hasValidUpi && !editingUpi && (
                  <button
                    type="button"
                    onClick={() => setEditingUpi(true)}
                    className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                )}
              </div>

              {editingUpi ? (
                <form onSubmit={handleSaveInlineUpi} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      id="inline-upi-input"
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
                      className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-hairline bg-canvas/50 font-mono text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-ink text-white text-sm font-medium hover:bg-ink/90 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Save
                    </button>
                  </div>
                  {upiError && (
                    <p className="text-xs text-red-600" role="alert">
                      {upiError}
                    </p>
                  )}
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-canvas border border-hairline">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-ink truncate">
                      {upiIdToPhone(upiId) || upiId}
                    </p>
                    <p className="text-[11px] text-ink-muted truncate">
                      Note: Save365 Challenge - Rs {amount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('upi')}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    aria-label="Copy savings recipient"
                  >
                    {copiedKey === 'upi' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-brand" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {upiIdToPhone(upiId) && !editingUpi && (
              <p className="text-xs text-ink-secondary">
                If your payment app can’t open this payment, tap Edit and enter the UPI ID shown in that app.
              </p>
            )}

            {/* UPI App Chooser */}
            <div>
              <p className="text-xs font-medium text-ink-secondary mb-2.5">
                Choose your UPI app
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {UPI_APPS.map((app) => {
                  const isPreferred = preferredApp === app.id;
                  const isLaunched = launchedApp === app.id;

                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => handleAppClick(app.id)}
                      className={`min-h-[58px] px-3.5 py-2.5 rounded-xl border text-left transition-all duration-150 flex items-center gap-3 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        isLaunched
                          ? 'border-brand bg-brand-soft'
                          : isPreferred
                            ? 'border-brand-border bg-surface hover:border-brand'
                            : 'border-hairline bg-surface hover:border-brand-border hover:bg-canvas/70'
                      }`}
                    >
                      <UpiAppMark appId={app.id} />
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink truncate">
                          {app.name}
                        </span>
                        <span className="block text-[11px] text-ink-muted truncate">
                          {isLaunched ? 'Launched' : isPreferred ? 'Last used' : app.id === 'other' ? 'Any UPI app' : 'Direct link'}
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    </button>
                  );
                })}
              </div>

              {/* Optional on-device QR toggle */}
              {hasValidUpi && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQr((prev) => !prev)}
                    className="min-h-[38px] text-xs font-medium text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    {showQr ? 'Hide UPI QR code' : 'Show UPI QR code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy('link')}
                    className="min-h-[38px] text-xs font-medium text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'link' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-brand" />
                        Link copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy UPI link
                      </>
                    )}
                  </button>
                </div>
              )}

              {showQr && hasValidUpi && qrDataUrl && (
                <div className="mt-3 pt-4 border-t border-hairline flex flex-col items-center text-center animate-fade-in">
                  <img
                    src={qrDataUrl}
                    alt={`UPI QR code for ${formatINR(amount)} to ${upiIdToPhone(upiId) || upiId}`}
                    className="w-44 h-44 rounded-xl border border-hairline bg-white p-2"
                    referrerPolicy="no-referrer"
                  />
                  <p className="mt-2 text-xs text-ink-secondary">
                    Scan with a compatible UPI app to pay{' '}
                    <span className="font-mono font-semibold text-ink">
                      {formatINR(amount)}
                    </span>
                  </p>
                </div>
              )}
            </div>

            {/* Confirmation CTA after returning from UPI app */}
            <div className="pt-4 border-t border-hairline space-y-2.5">
              {launchedApp ? (
                <p className="text-xs text-brand font-medium text-center">
                  Returned from {launchedAppName}? Confirm below to mark {formatINR(amount)} as paid.
                </p>
              ) : (
                <p className="text-xs text-ink-muted text-center">
                  Already transferred {formatINR(amount)}? Mark it paid directly below.
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  onMarkPaid(amount, launchedApp ?? (showQr ? 'qr' : 'manual'));
                  onClose();
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                  launchedApp
                    ? 'bg-brand text-white hover:bg-brand-hover'
                    : 'bg-ink text-white hover:bg-ink/90'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark {formatINR(amount)} as Paid
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function UpiAppMark({ appId }: { appId: UpiAppId }) {
  switch (appId) {
    case 'gpay':
      return (
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-[#EEF4FF] text-[#1A73E8] font-display text-xs font-bold flex items-center justify-center shrink-0"
        >
          G
        </span>
      );
    case 'phonepe':
      return (
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-[#F2ECFA] text-[#5F259F] font-display text-xs font-bold flex items-center justify-center shrink-0"
        >
          Pe
        </span>
      );
    case 'paytm':
      return (
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-[#E6F6FC] text-[#0077B6] font-display text-xs font-bold flex items-center justify-center shrink-0"
        >
          Pm
        </span>
      );
    case 'other':
      return (
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-lg bg-brand-soft text-brand font-display text-[11px] font-bold flex items-center justify-center shrink-0"
        >
          UPI
        </span>
      );
  }
}
