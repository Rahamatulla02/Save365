import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid3X3,
  Home,
  Settings,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  AppTab,
  PaidTileRecord,
  PickerMood,
  Save365State,
  UpiAppId,
} from './types';
import {
  TOTAL_GOAL,
  computeStreaks,
  computeSummary,
  createEmptyState,
  formatINR,
  getLocalDateKey,
  pickSmartAmount,
} from './utils/savings';
import { loadStateFromStorage, saveStateToStorage } from './utils/storage';
import { DashboardSummary } from './components/DashboardSummary';
import { SmartPicker } from './components/SmartPicker';
import { SavingsGrid } from './components/SavingsGrid';
import { PaymentSheet } from './components/PaymentSheet';
import { SettingsBackupView } from './components/SettingsBackupView';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [state, setState] = useState<Save365State>(() => loadStateFromStorage());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [selectedMood, setSelectedMood] = useState<PickerMood | null>(null);
  const [suggestedAmount, setSuggestedAmount] = useState<number | null>(null);
  const [highlightedAmount, setHighlightedAmount] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    undoAmount?: number;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Persist every state change to localStorage immediately
  useEffect(() => {
    saveStateToStorage(state);
  }, [state]);

  const showToast = useCallback((text: string, undoAmount?: number) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ text, undoAmount });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const summary = useMemo(() => computeSummary(state), [state]);

  const handleSaveUpi = useCallback((upiId: string, payeeName?: string) => {
    setState((prev) => ({
      ...prev,
      upiId,
      payeeName: payeeName !== undefined ? payeeName : prev.payeeName,
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleMarkPaid = useCallback(
    (amount: number, app: PaidTileRecord['app']) => {
      const nowIso = new Date().toISOString();
      const dateKey = getLocalDateKey();

      setState((prev) => {
        const nextPaidTiles: Record<string, PaidTileRecord> = {
          ...prev.paidTiles,
          [String(amount)]: {
            amount,
            paidAt: nowIso,
            dateKey,
            app,
          },
        };
        const { computedBestStreak } = computeStreaks(nextPaidTiles);
        const preferredApp: UpiAppId | null =
          app && ['gpay', 'phonepe', 'paytm', 'other'].includes(app)
            ? (app as UpiAppId)
            : prev.preferredApp;

        return {
          ...prev,
          paidTiles: nextPaidTiles,
          preferredApp,
          bestStreak: Math.max(prev.bestStreak, computedBestStreak),
          updatedAt: nowIso,
        };
      });

      // Clear suggestion if the user just paid that suggested tile
      setSuggestedAmount((prev) => (prev === amount ? null : prev));
      setHighlightedAmount((prev) => (prev === amount ? null : prev));

      showToast(`${formatINR(amount)} marked as paid`, amount);
    },
    [showToast]
  );

  const handleMarkUnpaid = useCallback(
    (amount: number) => {
      setState((prev) => {
        const nextPaidTiles = { ...prev.paidTiles };
        delete nextPaidTiles[String(amount)];
        return {
          ...prev,
          paidTiles: nextPaidTiles,
          updatedAt: new Date().toISOString(),
        };
      });
      showToast(`${formatINR(amount)} moved back to unpaid`);
    },
    [showToast]
  );

  const handlePickMood = useCallback(
    (mood: PickerMood) => {
      const picked = pickSmartAmount(state.paidTiles, mood);
      setSelectedMood(mood);
      setSuggestedAmount(picked);
      setHighlightedAmount(picked);
    },
    [state.paidTiles]
  );

  const handleShuffleMood = useCallback(() => {
    const mood = selectedMood ?? 'surprise';
    const picked = pickSmartAmount(state.paidTiles, mood, suggestedAmount);
    setSelectedMood(mood);
    setSuggestedAmount(picked);
    setHighlightedAmount(picked);
  }, [selectedMood, state.paidTiles, suggestedAmount]);

  const handleLocateInGrid = useCallback((amount: number) => {
    setHighlightedAmount(amount);
    setActiveTab('grid');
  }, []);

  const handleQuickSurpriseAction = useCallback(() => {
    const picked = pickSmartAmount(state.paidTiles, 'surprise');
    if (picked !== null) {
      setSelectedMood('surprise');
      setSuggestedAmount(picked);
      setHighlightedAmount(picked);
      setSelectedTile(picked);
    }
  }, [state.paidTiles]);

  const handleImportState = useCallback(
    (backup: Save365State, mode: 'replace' | 'merge') => {
      setState((prev) => {
        if (mode === 'replace') {
          return { ...backup, updatedAt: new Date().toISOString() };
        }
        const mergedTiles: Record<string, PaidTileRecord> = {
          ...prev.paidTiles,
          ...backup.paidTiles,
        };
        const { computedBestStreak } = computeStreaks(mergedTiles);
        return {
          version: 1,
          upiId: backup.upiId || prev.upiId,
          payeeName: backup.payeeName || prev.payeeName,
          preferredApp: backup.preferredApp || prev.preferredApp,
          paidTiles: mergedTiles,
          bestStreak: Math.max(prev.bestStreak, backup.bestStreak, computedBestStreak),
          updatedAt: new Date().toISOString(),
        };
      });
      setSuggestedAmount(null);
      setHighlightedAmount(null);
    },
    []
  );

  const handleResetAll = useCallback(() => {
    setState((prev) => ({
      ...createEmptyState(),
      upiId: prev.upiId,
      payeeName: prev.payeeName,
    }));
    setSelectedMood(null);
    setSuggestedAmount(null);
    setHighlightedAmount(null);
  }, []);

  const activePaidRecord =
    selectedTile !== null ? state.paidTiles[String(selectedTile)] ?? null : null;

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col">
      {/* Top Bar: 3-zone contract on desktop, compact 52px header on mobile */}
      <header className="sticky top-0 z-30 bg-surface/92 backdrop-blur-md border-b border-hairline pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[52px] lg:h-[60px] flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-md"
          >
            Save365
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {(
              [
                { id: 'home', label: 'Overview' },
                { id: 'grid', label: '365 Grid' },
                { id: 'settings', label: 'UPI & Backup' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-ink border-brand font-semibold'
                      : 'text-ink-secondary border-transparent hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={summary.remainingCount === 0}
              onClick={handleQuickSurpriseAction}
              className="min-h-[38px] px-4 rounded-lg bg-brand text-white text-xs font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {summary.remainingCount === 0 ? 'Goal Reached' : 'Surprise Pick'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:py-8">
        {/* Desktop Overview: Full 2-column dashboard + 365 grid */}
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
            <div className="lg:col-span-5 space-y-5">
              <DashboardSummary
                summary={summary}
                upiId={state.upiId}
                onOpenSettings={() => setActiveTab('settings')}
                onSelectTile={setSelectedTile}
              />

              <SmartPicker
                paidTiles={state.paidTiles}
                selectedMood={selectedMood}
                suggestedAmount={suggestedAmount}
                onPickMood={handlePickMood}
                onShuffle={handleShuffleMood}
                onPayAmount={setSelectedTile}
                onLocateInGrid={handleLocateInGrid}
              />

              {/* Mobile preview shortcut to full grid */}
              <div className="lg:hidden bg-surface border border-hairline rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">Browse all 365 tiles</p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {summary.paidCount} paid · {summary.remainingCount} remaining to {formatINR(TOTAL_GOAL)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('grid')}
                  className="min-h-[44px] px-4 rounded-xl bg-surface-subtle text-ink text-xs font-semibold hover:bg-hairline/70 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                >
                  Open Grid
                </button>
              </div>
            </div>

            {/* Right column on desktop shows the live 365-tile grid right alongside the dashboard */}
            <div className="hidden lg:block lg:col-span-7">
              <SavingsGrid
                paidTiles={state.paidTiles}
                highlightedAmount={highlightedAmount}
                onClearHighlight={() => setHighlightedAmount(null)}
                onSelectTile={setSelectedTile}
              />
            </div>
          </div>
        )}

        {/* Full Grid View (Mobile & Desktop) */}
        {activeTab === 'grid' && (
          <SavingsGrid
            paidTiles={state.paidTiles}
            highlightedAmount={highlightedAmount}
            onClearHighlight={() => setHighlightedAmount(null)}
            onSelectTile={setSelectedTile}
          />
        )}

        {/* Settings & JSON Backup View */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto">
            <SettingsBackupView
              state={state}
              summary={summary}
              onSaveUpi={handleSaveUpi}
              onImportState={handleImportState}
              onResetAll={handleResetAll}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Navigation (Fixed thumb-zone, 60px high) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/94 backdrop-blur-md border-t border-hairline pb-safe"
      >
        <div className="grid grid-cols-3 h-[58px]">
          {(
            [
              { id: 'home', label: 'Home', Icon: Home },
              { id: 'grid', label: 'Grid', Icon: Grid3X3 },
              { id: 'settings', label: 'Settings', Icon: Settings },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${
                  active ? 'text-brand' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className={`text-[11px] leading-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Payment / Receipt Sheet */}
      <PaymentSheet
        amount={selectedTile}
        paidRecord={activePaidRecord}
        upiId={state.upiId}
        payeeName={state.payeeName}
        preferredApp={state.preferredApp}
        onClose={() => setSelectedTile(null)}
        onSaveUpiId={(upiId) => handleSaveUpi(upiId)}
        onMarkPaid={handleMarkPaid}
        onMarkUnpaid={handleMarkUnpaid}
      />

      {/* Non-intrusive Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-40 sm:max-w-sm rounded-xl bg-ink text-white px-4 py-3 shadow-lg flex items-center justify-between gap-3 animate-sheet-up"
        >
          <span className="inline-flex items-center gap-2 text-xs font-medium min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{toast.text}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {toast.undoAmount !== undefined && (
              <button
                type="button"
                onClick={() => {
                  handleMarkUnpaid(toast.undoAmount!);
                  setToast(null);
                }}
                className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer whitespace-nowrap"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-white/60 hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />
    </div>
  );
}
