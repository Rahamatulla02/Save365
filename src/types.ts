export type UpiAppId = 'gpay' | 'phonepe' | 'paytm' | 'other';

export type PickerMood = 'light' | 'medium' | 'heavy' | 'surprise';

export type GridFilter = 'all' | 'unpaid' | 'paid';

export type GridRange = 'all' | '1-100' | '101-200' | '201-300' | '301-365';

export type AppTab = 'home' | 'grid' | 'settings';

export interface PaidTileRecord {
  amount: number;
  paidAt: string; // ISO timestamp
  dateKey: string; // Local YYYY-MM-DD for streak accuracy
  app?: UpiAppId | 'manual' | 'qr';
}

export interface Save365State {
  version: number;
  upiId: string;
  payeeName: string;
  preferredApp: UpiAppId | null;
  paidTiles: Record<string, PaidTileRecord>;
  bestStreak: number;
  updatedAt: string;
}

export interface SavingsSummary {
  totalSaved: number;
  remainingAmount: number;
  paidCount: number;
  remainingCount: number;
  progressPercent: number;
  currentStreak: number;
  bestStreak: number;
  savedToday: boolean;
  todayTotal: number;
  averageSaved: number;
  recentPayments: PaidTileRecord[];
}

export interface ParsedBackup {
  state: Save365State;
  paidCount: number;
  totalSaved: number;
}
