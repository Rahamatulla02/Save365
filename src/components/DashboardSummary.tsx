import { Flame, CheckCircle2, CalendarDays, Cloud } from 'lucide-react';
import type { User } from 'firebase/auth';
import { SavingsSummary } from '../types';
import { TOTAL_GOAL, TOTAL_TILES, formatINR, formatDisplayDate, getAppLabel } from '../utils/savings';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DashboardSummaryProps {
  summary: SavingsSummary;
  onSelectTile: (amount: number) => void;
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  syncing: boolean;
  authError: string | null;
  onSignIn: () => void;
  onOpenSettings: () => void;
}

export function DashboardSummary({
  summary,
  onSelectTile,
  user,
  authReady,
  signingIn,
  syncing,
  authError,
  onSignIn,
  onOpenSettings,
}: DashboardSummaryProps) {
  const ringSize = 84;
  const strokeWidth = 8;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (summary.progressPercent / 100) * circumference;

  const isComplete = summary.paidCount === TOTAL_TILES;

  return (
    <section
      aria-label="Savings Overview"
      className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6"
    >
      {/* Top row: Total saved + Progress ring */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-secondary">
            Total saved · {summary.paidCount} of {TOTAL_TILES} days
          </p>
          <p className="mt-1.5 font-mono text-3xl sm:text-4xl font-semibold tracking-tight text-ink tabular-nums">
            {formatINR(summary.totalSaved)}
          </p>
          <p className="mt-1.5 text-sm text-ink-secondary tabular-nums">
            {isComplete ? (
              <span className="font-medium text-brand inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Challenge complete — goal reached
              </span>
            ) : (
              <>
                <span className="font-mono font-medium text-ink">
                  {formatINR(summary.remainingAmount)}
                </span>{' '}
                remaining to reach {formatINR(TOTAL_GOAL)}
              </>
            )}
          </p>
        </div>

        {/* Circular completion ring */}
        <div
          className="relative shrink-0 flex items-center justify-center"
          style={{ width: ringSize, height: ringSize }}
          aria-label={`${summary.progressPercent.toFixed(1)} percent complete`}
        >
          <svg
            width={ringSize}
            height={ringSize}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              stroke="#E6ECE9"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="none"
              stroke="#0B6B4F"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-300 ease-out"
            />
          </svg>
          <span className="absolute font-mono text-sm font-semibold text-ink tabular-nums">
            {summary.progressPercent < 10 && summary.progressPercent > 0
              ? summary.progressPercent.toFixed(1)
              : Math.round(summary.progressPercent)}
            %
          </span>
        </div>
      </div>

      {/* Linear visual progress bar */}
      <div className="mt-5">
        <div
          className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(summary.progressPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Challenge completion progress"
        >
          <div
            className="h-full rounded-full bg-brand transition-all duration-300 ease-out"
            style={{ width: `${Math.max(summary.progressPercent > 0 ? 1.5 : 0, summary.progressPercent)}%` }}
          />
        </div>
      </div>

      {/* Hairline-separated metrics row (no nested cards) */}
      <div className="mt-5 pt-5 border-t border-hairline grid grid-cols-3 gap-4">
        <div>
          <p className="text-xs font-medium text-ink-muted flex items-center gap-1">
            <Flame
              className={`w-3.5 h-3.5 shrink-0 ${
                summary.currentStreak > 0 ? 'text-brand' : 'text-ink-muted'
              }`}
            />
            Streak
          </p>
          <p className="mt-1 font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums">
            {summary.currentStreak}
            <span className="ml-1 font-sans text-xs font-normal text-ink-muted">
              {summary.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-muted">Best streak</p>
          <p className="mt-1 font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums">
            {summary.bestStreak}
            <span className="ml-1 font-sans text-xs font-normal text-ink-muted">
              {summary.bestStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-muted flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
            Today
          </p>
          <p className="mt-1 font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums">
            {summary.savedToday ? formatINR(summary.todayTotal) : '—'}
          </p>
        </div>
      </div>

      {/* Inline Google Account / Cloud Streak Sync Row */}
      {authReady && (
        <div className="mt-5 pt-4 border-t border-hairline">
          {user ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google account'}
                    className="w-8 h-8 rounded-full object-cover border border-hairline shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full bg-brand-soft text-brand text-xs font-bold flex items-center justify-center shrink-0"
                  >
                    {(user.displayName || user.email || 'S').charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[11px] text-ink-muted inline-flex items-center gap-1">
                    <Cloud className="w-3 h-3 text-brand shrink-0" />
                    {syncing ? 'Syncing streak…' : 'Streak backed up to Google'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-subtle transition-colors shrink-0 whitespace-nowrap cursor-pointer"
              >
                Account
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">Save your streak online</p>
                  <p className="text-xs text-ink-secondary">
                    Sign in with Google to keep your progress across devices
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={onSignIn}
                  loading={signingIn}
                  size="sm"
                  label="Sign in"
                />
              </div>
              {authError && (
                <p role="alert" className="text-xs text-red-600">
                  {authError}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Recent payments log (compact hairline list) */}
      {summary.recentPayments.length > 0 && (
        <div className="mt-5 pt-4 border-t border-hairline">
          <p className="text-xs font-medium text-ink-muted mb-2.5">Recent payments</p>
          <ul className="divide-y divide-hairline/70">
            {summary.recentPayments.slice(0, 3).map((rec) => (
              <li key={rec.amount}>
                <button
                  type="button"
                  onClick={() => onSelectTile(rec.amount)}
                  className="w-full py-2 min-h-[44px] flex items-center justify-between gap-3 text-left hover:bg-surface-subtle/60 -mx-2 px-2 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                    <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {formatINR(rec.amount)}
                    </span>
                    <span className="text-xs text-ink-muted truncate">
                      {getAppLabel(rec.app)}
                    </span>
                  </div>
                  <span className="text-xs text-ink-muted whitespace-nowrap shrink-0 tabular-nums">
                    {formatDisplayDate(rec.paidAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
