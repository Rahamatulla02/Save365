import {
  PaidTileRecord,
  ParsedBackup,
  PickerMood,
  Save365State,
  SavingsSummary,
  UpiAppId,
} from '../types';

export const TOTAL_TILES = 365;
export const TOTAL_GOAL = (TOTAL_TILES * (TOTAL_TILES + 1)) / 2; // 66795
export const ALL_AMOUNTS: number[] = Array.from({ length: TOTAL_TILES }, (_, i) => i + 1);

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return `₹${inrFormatter.format(Math.round(amount))}`;
}

/**
 * Returns local calendar date string YYYY-MM-DD so streaks follow the user's day.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalDateKey(dt);
}

export function formatDisplayDate(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return 'Unknown date';
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayTime(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function computeStreaks(paidTiles: Record<string, PaidTileRecord>): {
  currentStreak: number;
  computedBestStreak: number;
} {
  const dateSet = new Set<string>();
  for (const record of Object.values(paidTiles)) {
    if (record.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(record.dateKey)) {
      dateSet.add(record.dateKey);
    }
  }

  if (dateSet.size === 0) {
    return { currentStreak: 0, computedBestStreak: 0 };
  }

  const today = getLocalDateKey();
  const yesterday = shiftDateKey(today, -1);

  // Current streak counts consecutive days ending today, or yesterday if not saved yet today.
  let currentStreak = 0;
  let cursor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : null;
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Best streak across entire history
  const sorted = Array.from(dateSet).sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (shiftDateKey(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  return { currentStreak, computedBestStreak: best };
}

export function computeSummary(state: Save365State): SavingsSummary {
  const records = Object.values(state.paidTiles);
  let totalSaved = 0;
  const todayKey = getLocalDateKey();
  let todayTotal = 0;
  let savedToday = false;

  for (const rec of records) {
    totalSaved += rec.amount;
    if (rec.dateKey === todayKey) {
      savedToday = true;
      todayTotal += rec.amount;
    }
  }

  const paidCount = records.length;
  const remainingCount = Math.max(0, TOTAL_TILES - paidCount);
  const remainingAmount = Math.max(0, TOTAL_GOAL - totalSaved);
  const progressPercent = Math.min(100, (totalSaved / TOTAL_GOAL) * 100);
  const { currentStreak, computedBestStreak } = computeStreaks(state.paidTiles);
  const bestStreak = Math.max(state.bestStreak || 0, computedBestStreak);
  const averageSaved = paidCount > 0 ? Math.round(totalSaved / paidCount) : 0;

  const recentPayments = [...records]
    .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime())
    .slice(0, 6);

  return {
    totalSaved,
    remainingAmount,
    paidCount,
    remainingCount,
    progressPercent,
    currentStreak,
    bestStreak,
    savedToday,
    todayTotal,
    averageSaved,
    recentPayments,
  };
}

export function getMoodRange(mood: PickerMood): { min: number; max: number; label: string; rangeLabel: string } {
  switch (mood) {
    case 'light':
      return { min: 1, max: 100, label: 'Light', rangeLabel: '₹1–₹100' };
    case 'medium':
      return { min: 101, max: 250, label: 'Medium', rangeLabel: '₹101–₹250' };
    case 'heavy':
      return { min: 251, max: 365, label: 'Heavy', rangeLabel: '₹251–₹365' };
    case 'surprise':
      return { min: 1, max: 365, label: 'Surprise', rangeLabel: 'Any unpaid' };
  }
}

export function getUnpaidCountsByMood(paidTiles: Record<string, PaidTileRecord>): Record<PickerMood, number> {
  let light = 0;
  let medium = 0;
  let heavy = 0;
  for (let amount = 1; amount <= TOTAL_TILES; amount++) {
    if (!paidTiles[String(amount)]) {
      if (amount <= 100) light++;
      else if (amount <= 250) medium++;
      else heavy++;
    }
  }
  return {
    light,
    medium,
    heavy,
    surprise: light + medium + heavy,
  };
}

export function pickSmartAmount(
  paidTiles: Record<string, PaidTileRecord>,
  mood: PickerMood,
  excludeAmount?: number | null
): number | null {
  const unpaidAll = ALL_AMOUNTS.filter((n) => !paidTiles[String(n)]);
  if (unpaidAll.length === 0) return null;

  let pool: number[];
  if (mood === 'light') {
    pool = unpaidAll.filter((n) => n <= 100);
    if (pool.length === 0) {
      pool = unpaidAll.slice(0, Math.max(1, Math.ceil(unpaidAll.length / 3)));
    }
  } else if (mood === 'medium') {
    pool = unpaidAll.filter((n) => n >= 101 && n <= 250);
    if (pool.length === 0) {
      const start = Math.floor(unpaidAll.length / 3);
      const end = Math.ceil((unpaidAll.length * 2) / 3);
      pool = unpaidAll.slice(start, Math.max(start + 1, end));
    }
  } else if (mood === 'heavy') {
    pool = unpaidAll.filter((n) => n >= 251);
    if (pool.length === 0) {
      const start = Math.floor((unpaidAll.length * 2) / 3);
      pool = unpaidAll.slice(start);
    }
  } else {
    pool = unpaidAll;
  }

  const filteredPool =
    excludeAmount && pool.length > 1 ? pool.filter((n) => n !== excludeAmount) : pool;

  const idx = Math.floor(Math.random() * filteredPool.length);
  return filteredPool[idx] ?? null;
}

export function getAppLabel(app?: PaidTileRecord['app']): string {
  switch (app) {
    case 'gpay':
      return 'Google Pay';
    case 'phonepe':
      return 'PhonePe';
    case 'paytm':
      return 'Paytm';
    case 'other':
      return 'Other UPI';
    case 'qr':
      return 'UPI QR';
    case 'manual':
      return 'Direct entry';
    default:
      return 'Marked paid';
  }
}

export function createEmptyState(): Save365State {
  return {
    version: 1,
    upiId: '',
    payeeName: 'Save365 Vault',
    preferredApp: null,
    paidTiles: {},
    bestStreak: 0,
    updatedAt: new Date().toISOString(),
  };
}

const VALID_APPS = new Set<string>(['gpay', 'phonepe', 'paytm', 'other', 'manual', 'qr']);

export function parseBackupJson(rawText: string): { ok: true; data: ParsedBackup } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'That file is not valid JSON. Please select a Save365 backup file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Invalid backup format. Expected a Save365 JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  const sourceTiles =
    obj.paidTiles && typeof obj.paidTiles === 'object' && !Array.isArray(obj.paidTiles)
      ? (obj.paidTiles as Record<string, unknown>)
      : null;

  if (!sourceTiles) {
    return { ok: false, error: 'Backup is missing paid tile records.' };
  }

  const cleanTiles: Record<string, PaidTileRecord> = {};
  let totalSaved = 0;

  for (const [key, value] of Object.entries(sourceTiles)) {
    const amount = Number(key);
    if (!Number.isInteger(amount) || amount < 1 || amount > TOTAL_TILES) continue;
    if (!value || typeof value !== 'object') continue;
    const rec = value as Record<string, unknown>;
    const paidAt = typeof rec.paidAt === 'string' ? rec.paidAt : new Date().toISOString();
    const dateKey =
      typeof rec.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.dateKey)
        ? rec.dateKey
        : getLocalDateKey(new Date(paidAt));
    const app =
      typeof rec.app === 'string' && VALID_APPS.has(rec.app)
        ? (rec.app as PaidTileRecord['app'])
        : 'manual';

    cleanTiles[String(amount)] = { amount, paidAt, dateKey, app };
    totalSaved += amount;
  }

  const upiId = typeof obj.upiId === 'string' ? obj.upiId.trim() : '';
  const payeeName =
    typeof obj.payeeName === 'string' && obj.payeeName.trim()
      ? obj.payeeName.trim()
      : 'Save365 Vault';
  const preferredApp =
    typeof obj.preferredApp === 'string' && ['gpay', 'phonepe', 'paytm', 'other'].includes(obj.preferredApp)
      ? (obj.preferredApp as UpiAppId)
      : null;
  const bestStreakInput =
    typeof obj.bestStreak === 'number' && Number.isFinite(obj.bestStreak) && obj.bestStreak >= 0
      ? Math.floor(obj.bestStreak)
      : 0;

  const { computedBestStreak } = computeStreaks(cleanTiles);

  const cleanState: Save365State = {
    version: 1,
    upiId,
    payeeName,
    preferredApp,
    paidTiles: cleanTiles,
    bestStreak: Math.max(bestStreakInput, computedBestStreak),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };

  return {
    ok: true,
    data: {
      state: cleanState,
      paidCount: Object.keys(cleanTiles).length,
      totalSaved,
    },
  };
}
