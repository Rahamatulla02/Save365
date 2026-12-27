import { Shuffle, ArrowUpRight, Grid3X3 } from 'lucide-react';
import { PaidTileRecord, PickerMood } from '../types';
import {
  formatINR,
  getMoodRange,
  getUnpaidCountsByMood,
} from '../utils/savings';

interface SmartPickerProps {
  paidTiles: Record<string, PaidTileRecord>;
  selectedMood: PickerMood | null;
  suggestedAmount: number | null;
  onPickMood: (mood: PickerMood) => void;
  onShuffle: () => void;
  onPayAmount: (amount: number) => void;
  onLocateInGrid: (amount: number) => void;
}

const MOODS: PickerMood[] = ['light', 'medium', 'heavy', 'surprise'];

export function SmartPicker({
  paidTiles,
  selectedMood,
  suggestedAmount,
  onPickMood,
  onShuffle,
  onPayAmount,
  onLocateInGrid,
}: SmartPickerProps) {
  const counts = getUnpaidCountsByMood(paidTiles);
  const allComplete = counts.surprise === 0;

  return (
    <section
      aria-label="Smart Amount Picker"
      className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Smart Amount Picker</h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Pick an unpaid tile to match today’s budget
          </p>
        </div>
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap shrink-0">
          {counts.surprise} left
        </span>
      </div>

      {/* Quick-pick mood buttons */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {MOODS.map((mood) => {
          const info = getMoodRange(mood);
          const isActive = selectedMood === mood;
          const remaining = counts[mood];
          const isFallback = mood !== 'surprise' && remaining === 0 && !allComplete;

          return (
            <button
              key={mood}
              type="button"
              disabled={allComplete}
              onClick={() => onPickMood(mood)}
              className={`min-h-[60px] px-3 py-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand active:scale-[0.98] ${
                isActive
                  ? 'bg-brand text-white border-brand'
                  : 'bg-canvas/70 text-ink border-hairline hover:bg-surface-subtle hover:border-brand-border'
              }`}
            >
              <span className="block text-sm font-semibold leading-tight whitespace-nowrap">
                {info.label}
              </span>
              <span
                className={`block mt-1 text-[11px] leading-tight tabular-nums whitespace-nowrap ${
                  isActive ? 'text-white/85' : 'text-ink-muted'
                }`}
              >
                {isFallback ? 'Fallback pool' : info.rangeLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected suggestion area */}
      {allComplete ? (
        <div className="mt-4 pt-4 border-t border-hairline text-sm text-brand font-medium">
          Every tile from ₹1 to ₹365 is paid. You reached ₹66,795.
        </div>
      ) : suggestedAmount !== null && selectedMood !== null ? (
        <div className="mt-4 pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
          <div>
            <p className="text-xs text-ink-muted">
              Suggested {getMoodRange(selectedMood).label.toLowerCase()} pick
            </p>
            <p className="mt-0.5 font-mono text-2xl font-semibold text-ink tabular-nums">
              {formatINR(suggestedAmount)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onShuffle}
              className="min-h-[44px] px-3 rounded-xl border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-subtle text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              aria-label="Pick another amount"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle
            </button>
            <button
              type="button"
              onClick={() => onLocateInGrid(suggestedAmount)}
              className="min-h-[44px] px-3 rounded-xl border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-subtle text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              aria-label={`Locate ${formatINR(suggestedAmount)} in grid`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              Find
            </button>
            <button
              type="button"
              onClick={() => onPayAmount(suggestedAmount)}
              className="min-h-[44px] px-4 rounded-xl bg-brand text-white hover:bg-brand-hover text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
            >
              Pay {formatINR(suggestedAmount)}
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-4 pt-4 border-t border-hairline text-xs text-ink-muted">
          Choose Light, Medium, Heavy, or Surprise to get a suggested tile for today.
        </p>
      )}
    </section>
  );
}
