import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { GridFilter, GridRange, PaidTileRecord } from '../types';
import { ALL_AMOUNTS, TOTAL_TILES, formatINR } from '../utils/savings';

interface SavingsGridProps {
  paidTiles: Record<string, PaidTileRecord>;
  highlightedAmount: number | null;
  onClearHighlight: () => void;
  onSelectTile: (amount: number) => void;
}

const FILTER_OPTIONS: { id: GridFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'paid', label: 'Paid' },
];

const RANGE_OPTIONS: { id: GridRange; label: string; min: number; max: number }[] = [
  { id: 'all', label: '₹1–365', min: 1, max: 365 },
  { id: '1-100', label: '₹1–100', min: 1, max: 100 },
  { id: '101-200', label: '₹101–200', min: 101, max: 200 },
  { id: '201-300', label: '₹201–300', min: 201, max: 300 },
  { id: '301-365', label: '₹301–365', min: 301, max: 365 },
];

export function SavingsGrid({
  paidTiles,
  highlightedAmount,
  onClearHighlight,
  onSelectTile,
}: SavingsGridProps) {
  const [filter, setFilter] = useState<GridFilter>('all');
  const [range, setRange] = useState<GridRange>('all');
  const [query, setQuery] = useState('');
  const tileRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  // Scroll highlighted tile into view and ensure it isn't hidden by filters
  useEffect(() => {
    if (highlightedAmount === null) return;
    setFilter('all');
    setRange('all');
    setQuery('');

    const timer = window.setTimeout(() => {
      const el = tileRefs.current[highlightedAmount];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      }
    }, 60);

    return () => window.clearTimeout(timer);
  }, [highlightedAmount]);

  const paidCount = Object.keys(paidTiles).length;
  const unpaidCount = TOTAL_TILES - paidCount;

  const visibleAmounts = useMemo(() => {
    const activeRange = RANGE_OPTIONS.find((r) => r.id === range) ?? RANGE_OPTIONS[0];
    const cleanQuery = query.trim().replace(/[^\d]/g, '');

    return ALL_AMOUNTS.filter((amount) => {
      if (amount < activeRange.min || amount > activeRange.max) return false;
      const isPaid = Boolean(paidTiles[String(amount)]);
      if (filter === 'paid' && !isPaid) return false;
      if (filter === 'unpaid' && isPaid) return false;
      if (cleanQuery && !String(amount).includes(cleanQuery)) return false;
      return true;
    });
  }, [paidTiles, filter, range, query]);

  return (
    <section
      aria-label="365-Tile Savings Grid"
      className="bg-surface border border-hairline rounded-2xl p-4 sm:p-6"
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-ink">
            Savings Grid · ₹1 to ₹365
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            {paidCount} paid · {unpaidCount} unpaid — tap any tile to pay or view receipt
          </p>
        </div>

        {/* Minimal legend (color + check icon, never hue-only) */}
        <div className="flex items-center gap-4 text-xs text-ink-secondary shrink-0">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3.5 h-3.5 rounded bg-brand-soft border border-brand-border inline-flex items-center justify-center">
              <Check className="w-2.5 h-2.5 text-brand" strokeWidth={3} />
            </span>
            Paid
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3.5 h-3.5 rounded bg-surface border border-hairline inline-block" />
            Unpaid
          </span>
        </div>
      </div>

      {/* Controls: Filter segmented buttons + Search input */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-subtle self-start"
          role="group"
          aria-label="Filter tiles by payment status"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const count =
              opt.id === 'all' ? TOTAL_TILES : opt.id === 'paid' ? paidCount : unpaidCount;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  active
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 sm:max-w-[200px] sm:ml-auto">
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            inputMode="numeric"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find ₹ amount"
            aria-label="Search tile amount"
            className="w-full min-h-[44px] sm:min-h-[40px] pl-9 pr-9 rounded-xl border border-hairline bg-canvas/50 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand font-mono tabular-nums"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Range jump tabs */}
      <div
        className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        role="group"
        aria-label="Jump to amount range"
      >
        {RANGE_OPTIONS.map((r) => {
          const active = range === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                active
                  ? 'border-brand bg-brand-soft text-brand font-semibold'
                  : 'border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-surface-subtle'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {/* Grid of 365 tiles */}
      {visibleAmounts.length === 0 ? (
        <div className="mt-6 py-12 text-center border-t border-hairline">
          <p className="text-sm font-medium text-ink">No matching tiles</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Try switching the filter or clearing your search.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setRange('all');
              setQuery('');
            }}
            className="mt-4 min-h-[40px] px-4 rounded-xl border border-hairline text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
          >
            Show all 365 tiles
          </button>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-5 sm:grid-cols-7 md:grid-cols-8 lg:grid-cols-6 xl:grid-cols-9 gap-2">
          {visibleAmounts.map((amount) => {
            const isPaid = Boolean(paidTiles[String(amount)]);
            const isHighlighted = highlightedAmount === amount;

            return (
              <button
                key={amount}
                ref={(el) => {
                  tileRefs.current[amount] = el;
                }}
                type="button"
                onClick={() => {
                  if (isHighlighted) onClearHighlight();
                  onSelectTile(amount);
                }}
                aria-label={`${formatINR(amount)}, ${isPaid ? 'paid' : 'unpaid'}${
                  isHighlighted ? ', suggested pick' : ''
                }`}
                aria-pressed={isPaid}
                className={`relative min-h-[48px] px-1 rounded-xl border flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  isPaid
                    ? 'bg-brand-soft border-brand-border text-brand-hover hover:border-brand'
                    : 'bg-surface border-hairline text-ink hover:border-brand hover:bg-canvas/70'
                } ${isHighlighted ? 'ring-2 ring-brand ring-offset-1 border-brand' : ''}`}
              >
                {isPaid && (
                  <Check
                    className="w-3 h-3 text-brand absolute top-1 right-1"
                    strokeWidth={2.75}
                    aria-hidden="true"
                  />
                )}
                <span className="font-mono text-[13px] font-semibold tabular-nums leading-none">
                  ₹{amount}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
