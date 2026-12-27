import { Award, CheckCircle2, Lock, Mountain, Scale, Sprout } from 'lucide-react';
import { TOTAL_GOAL, formatINR } from '../utils/savings';

export interface MilestoneDef {
  id: 'm25' | 'm50' | 'm75' | 'm100';
  percent: number;
  title: string;
  targetAmount: number;
  description: string;
}

export const MILESTONES: MilestoneDef[] = [
  {
    id: 'm25',
    percent: 25,
    title: 'Quarter Mark',
    targetAmount: Math.ceil(TOTAL_GOAL * 0.25), // ₹16,699
    description: 'Strong start on your yearly habit',
  },
  {
    id: 'm50',
    percent: 50,
    title: 'Halfway There',
    targetAmount: Math.ceil(TOTAL_GOAL * 0.5), // ₹33,398
    description: 'Half of your ₹66,795 goal saved',
  },
  {
    id: 'm75',
    percent: 75,
    title: 'Final Stretch',
    targetAmount: Math.ceil(TOTAL_GOAL * 0.75), // ₹50,097
    description: 'Three-quarters done — keep going',
  },
  {
    id: 'm100',
    percent: 100,
    title: 'Goal Complete',
    targetAmount: TOTAL_GOAL, // ₹66,795
    description: 'All 365 days saved',
  },
];

function MilestoneIcon({ id, unlocked }: { id: MilestoneDef['id']; unlocked: boolean }) {
  const cls = `w-5 h-5 ${unlocked ? 'text-brand' : 'text-ink-muted'}`;
  switch (id) {
    case 'm25':
      return <Sprout className={cls} strokeWidth={unlocked ? 2.2 : 1.8} />;
    case 'm50':
      return <Scale className={cls} strokeWidth={unlocked ? 2.2 : 1.8} />;
    case 'm75':
      return <Mountain className={cls} strokeWidth={unlocked ? 2.2 : 1.8} />;
    case 'm100':
      return <Award className={cls} strokeWidth={unlocked ? 2.2 : 1.8} />;
  }
}

interface MilestoneBadgesProps {
  totalSaved: number;
}

export function MilestoneBadges({ totalSaved }: MilestoneBadgesProps) {
  const unlockedCount = MILESTONES.filter((m) => totalSaved >= m.targetAmount).length;
  const nextMilestone = MILESTONES.find((m) => totalSaved < m.targetAmount) ?? null;

  return (
    <section
      aria-label="Milestone Badges"
      className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Milestones</h2>
          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
            {nextMilestone
              ? `Next: ${nextMilestone.percent}% (${formatINR(nextMilestone.targetAmount - totalSaved)} to go)`
              : 'All four milestones unlocked'}
          </p>
        </div>
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap shrink-0">
          {unlockedCount} of {MILESTONES.length} unlocked
        </span>
      </div>

      <div className="mt-4 divide-y divide-hairline">
        {MILESTONES.map((milestone) => {
          const unlocked = totalSaved >= milestone.targetAmount;
          const remaining = Math.max(0, milestone.targetAmount - totalSaved);
          const pct = Math.min(100, (totalSaved / milestone.targetAmount) * 100);

          return (
            <div
              key={milestone.id}
              className="py-3.5 first:pt-1 last:pb-0 flex items-center gap-3.5"
              aria-label={`${milestone.percent}% ${milestone.title}, ${
                unlocked ? 'unlocked' : `locked, ${formatINR(remaining)} remaining`
              }`}
            >
              {/* Emblem */}
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                  unlocked
                    ? 'bg-brand-soft border-brand-border'
                    : 'bg-surface-subtle border-hairline'
                }`}
              >
                <MilestoneIcon id={milestone.id} unlocked={unlocked} />
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-ink truncate">
                    <span className="font-mono tabular-nums">{milestone.percent}%</span>
                    <span className="mx-1.5 text-ink-muted font-normal" aria-hidden="true">
                      ·
                    </span>
                    {milestone.title}
                  </p>
                  <span
                    className={`text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums ${
                      unlocked ? 'text-brand' : 'text-ink-muted'
                    }`}
                  >
                    {unlocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Unlocked
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 shrink-0" />
                        {formatINR(milestone.targetAmount)}
                      </>
                    )}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center gap-3">
                  <div
                    className="h-1.5 flex-1 rounded-full bg-surface-subtle overflow-hidden"
                    role="progressbar"
                    aria-valuenow={Math.round(pct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${milestone.title} progress`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ease-out ${
                        unlocked ? 'bg-brand' : 'bg-ink-muted/45'
                      }`}
                      style={{ width: `${pct > 0 ? Math.max(2, pct) : 0}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                    {unlocked ? formatINR(milestone.targetAmount) : `${formatINR(remaining)} left`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
