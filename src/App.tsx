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
import { MilestoneBadges, MILESTONES } from './components/MilestoneBadges';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useAuth } from './context/AuthContext';
import {
  replaceCloudProgress,
  savePaidTileToCloud,
  syncOnSignIn,
} from './utils/cloudSync';

export default function App() {
  const { user, authReady, signingIn, authError, signInWithGoogle, signOut } = useAuth();
  const [state, setState] = useState<Save365State>(() => loadStateFromStorage());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [selectedMood, setSelectedMood] = useState<PickerMood | null>(null);
  const [suggestedAmount, setSuggestedAmount] = useState<number | null>(null);
  const [highlightedAmount, setHighlightedAmount] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef<Save365State>(state);
  const lastSyncedUidRef = useRef<string | null>(null);

  stateRef.current = state;

  // Persist every state change to localStorage immediately
  useEffect(() => {
    saveStateToStorage(state);
  }, [state]);

  const showToast = useCallback((text: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(text);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync local progress and cloud streak once per signed-in session
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      lastSyncedUidRef.current = null;
      return;
    }
    if (lastSyncedUidRef.current === user.uid) return;
    lastSyncedUidRef.current = user.uid;

    let active = true;
    setSyncing(true);
    syncOnSignIn(user, stateRef.current)
      .then((mergedState) => {
        if (!active) return;
        setState(mergedState);
        showToast('Streak synced to your Google account');
      })
      .catch(() => {
        if (!active) return;
        showToast('Could not sync streak right now');
      })
      .finally(() => {
        if (active) setSyncing(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user, showToast]);

  const handleSignIn = useCallback(async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      showToast('Signed in with Google');
    }
  }, [signInWithGoogle, showToast]);

  const handleSignOut = useCallback(async () => {
    await signOut();
    showToast('Signed out — progress stays saved locally');
  }, [signOut, showToast]);

  const handleSaveUpiId = useCallback(
    (upiId: string) => {
      setState((prev) => ({
        ...prev,
        upiId,
        updatedAt: new Date().toISOString(),
      }));
      showToast('Savings UPI ID saved locally');
    },
    [showToast]
  );

  const summary = useMemo(() => computeSummary(state), [state]);

  const handleMarkPaid = useCallback(
    (amount: number, app: PaidTileRecord['app']) => {
      const nowIso = new Date().toISOString();
      const dateKey = getLocalDateKey();
      const record: PaidTileRecord = {
        amount,
        paidAt: nowIso,
        dateKey,
        app,
      };

      const prev = stateRef.current;
      const nextPaidTiles: Record<string, PaidTileRecord> = {
        ...prev.paidTiles,
        [String(amount)]: record,
      };
      const { computedBestStreak } = computeStreaks(nextPaidTiles);
      const nextBestStreak = Math.max(prev.bestStreak, computedBestStreak);
      const nextPreferredApp: UpiAppId | null =
        app && ['gpay', 'phonepe', 'paytm', 'other'].includes(app)
          ? (app as UpiAppId)
          : prev.preferredApp;

      setState({
        ...prev,
        paidTiles: nextPaidTiles,
        preferredApp: nextPreferredApp,
        bestStreak: nextBestStreak,
        updatedAt: nowIso,
      });

      if (user) {
        void savePaidTileToCloud(
          user,
          record,
          nextPaidTiles,
          nextBestStreak,
          nextPreferredApp
        ).catch(() => {
          showToast('Saved locally — cloud sync will retry');
        });
      }

      // Clear suggestion if the user just paid that suggested tile
      setSuggestedAmount((curr) => (curr === amount ? null : curr));
      setHighlightedAmount((curr) => (curr === amount ? null : curr));

      // Celebrate when a payment crosses a new milestone threshold
      const prevTotal = Object.values(prev.paidTiles).reduce((s, r) => s + r.amount, 0);
      const nextTotal = prevTotal + (prev.paidTiles[String(amount)] ? 0 : amount);
      const newlyUnlocked = MILESTONES.filter(
        (m) => prevTotal < m.targetAmount && nextTotal >= m.targetAmount
      );
      const latestMilestone = newlyUnlocked[newlyUnlocked.length - 1];

      showToast(
        latestMilestone
          ? `Milestone unlocked: ${latestMilestone.percent}% ${latestMilestone.title}!`
          : `${formatINR(amount)} marked as paid`
      );
    },
    [showToast, user]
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
      const prev = stateRef.current;
      let nextState: Save365State;
      if (mode === 'replace') {
        nextState = { ...backup, updatedAt: new Date().toISOString() };
      } else {
        const mergedTiles: Record<string, PaidTileRecord> = {
          ...prev.paidTiles,
          ...backup.paidTiles,
        };
        const { computedBestStreak } = computeStreaks(mergedTiles);
        nextState = {
          version: 1,
          upiId: backup.upiId || prev.upiId,
          payeeName: backup.payeeName || prev.payeeName,
          preferredApp: backup.preferredApp || prev.preferredApp,
          paidTiles: mergedTiles,
          bestStreak: Math.max(prev.bestStreak, backup.bestStreak, computedBestStreak),
          updatedAt: new Date().toISOString(),
        };
      }

      setState(nextState);
      if (user) {
        void replaceCloudProgress(
          user,
          prev.paidTiles,
          nextState.paidTiles,
          nextState.bestStreak,
          nextState.preferredApp
        ).catch(() => {
          showToast('Restored locally — cloud sync will retry');
        });
      }

      setSuggestedAmount(null);
      setHighlightedAmount(null);
    },
    [showToast, user]
  );

  const handleResetAll = useCallback(() => {
    const prev = stateRef.current;
    const nextState: Save365State = {
      ...createEmptyState(),
      upiId: prev.upiId,
      payeeName: prev.payeeName,
    };
    setState(nextState);

    if (user) {
      void replaceCloudProgress(user, prev.paidTiles, {}, 0, null).catch(() => {
        showToast('Reset locally — cloud sync will retry');
      });
    }

    setSelectedMood(null);
    setSuggestedAmount(null);
    setHighlightedAmount(null);
  }, [showToast, user]);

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
                { id: 'settings', label: 'Backup' },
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

        {/* Mobile navigation strip below header (keeps clear of Netlify bottom badge) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-hairline grid grid-cols-3 h-[46px]"
        >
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
                className={`flex items-center justify-center gap-1.5 min-h-[44px] text-xs border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${
                  active
                    ? 'text-brand border-brand font-semibold'
                    : 'text-ink-muted border-transparent hover:text-ink font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.3 : 1.9} />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-16 lg:py-8">
        {/* Desktop Overview: Full 2-column dashboard + 365 grid */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Editorial intro header explaining Save365 and how it helps */}
            <section
              aria-label="About Save365"
              className="pb-5 lg:pb-6 border-b border-hairline flex flex-col lg:flex-row lg:items-end justify-between gap-4 lg:gap-8"
            >
              <div className="max-w-2xl">
                <h1 className="text-2xl sm:text-[28px] lg:text-[32px] font-bold tracking-tight text-ink leading-[1.18] [text-wrap:balance]">
                  Save ₹1 to ₹365 a day. Reach ₹66,795 in a year.
                </h1>
                <p className="mt-2 text-sm sm:text-[15px] text-ink-secondary leading-relaxed max-w-[62ch]">
                  Save365 turns a big yearly savings goal into flexible daily wins. Save a smaller amount on tight days and a bigger one when you can—each paid tile stays checked off permanently and builds your streak.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-ink-muted shrink-0">
                <span>1. Pick an unpaid tile</span>
                <span aria-hidden="true">·</span>
                <span>2. Transfer via UPI</span>
                <span aria-hidden="true">·</span>
                <span>3. Track & sync streak</span>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              <div className="lg:col-span-5 space-y-5">
                <DashboardSummary
                summary={summary}
                onSelectTile={setSelectedTile}
                user={user}
                authReady={authReady}
                signingIn={signingIn}
                syncing={syncing}
                authError={authError}
                onSignIn={handleSignIn}
                onOpenSettings={() => setActiveTab('settings')}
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

              <MilestoneBadges totalSaved={summary.totalSaved} />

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
              user={user}
              authReady={authReady}
              signingIn={signingIn}
              syncing={syncing}
              authError={authError}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onImportState={handleImportState}
              onResetAll={handleResetAll}
            />
          </div>
        )}
      </main>

      {/* Payment / Receipt Sheet */}
      <PaymentSheet
        amount={selectedTile}
        paidRecord={activePaidRecord}
        upiId={state.upiId}
        payeeName={state.payeeName}
        preferredApp={state.preferredApp}
        onClose={() => setSelectedTile(null)}
        onSaveUpiId={handleSaveUpiId}
        onMarkPaid={handleMarkPaid}
      />

      {/* Non-intrusive Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[106px] lg:top-auto lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-40 sm:max-w-sm rounded-xl bg-ink text-white px-4 py-3 shadow-lg flex items-center justify-between gap-3 animate-sheet-up"
        >
          <span className="inline-flex items-center gap-2 text-xs font-medium min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{toast}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-white/60 hover:text-white cursor-pointer shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />
    </div>
  );
}
