import { Save365State } from '../types';
import { createEmptyState, getLocalDateKey, parseBackupJson } from './savings';

export const STORAGE_KEY = 'save365_state_v1';

export function loadStateFromStorage(): Save365State {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = parseBackupJson(raw);
    if (parsed.ok) return parsed.data.state;
    return createEmptyState();
  } catch {
    return createEmptyState();
  }
}

export function saveStateToStorage(state: Save365State): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function exportStateAsJsonFile(state: Save365State): string {
  const payload = {
    app: 'Save365',
    exportedAt: new Date().toISOString(),
    ...state,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const filename = `save365-backup-${getLocalDateKey()}.json`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
