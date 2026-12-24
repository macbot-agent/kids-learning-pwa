import { getLocalDateKey } from './course';

export const SHOW_TOMORROW_STORAGE_KEY = 'learning_app.show_tomorrow.v1';

export interface ShowTomorrow {
  /** 보여줄 날짜 (YYYY-MM-DD) */
  dateKey: string;
  text: string;
}

export function getTomorrowDateKey(date: Date = new Date()): string {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return getLocalDateKey(next);
}

export function saveShowTomorrow(
  text: string,
  date: Date = new Date(),
  storage: Storage | null = typeof window !== 'undefined' ? window.localStorage : null
): ShowTomorrow {
  const entry: ShowTomorrow = { dateKey: getTomorrowDateKey(date), text };
  storage?.setItem(SHOW_TOMORROW_STORAGE_KEY, JSON.stringify(entry));
  return entry;
}

export function loadShowTomorrow(
  storage: Storage | null = typeof window !== 'undefined' ? window.localStorage : null
): ShowTomorrow | null {
  try {
    const raw = storage?.getItem(SHOW_TOMORROW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShowTomorrow;
    if (!parsed.dateKey || !parsed.text) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** 오늘 보여줄 것으로 골라 둔 항목이면 반환한다. */
export function getShowToday(
  date: Date = new Date(),
  storage: Storage | null = typeof window !== 'undefined' ? window.localStorage : null
): ShowTomorrow | null {
  const entry = loadShowTomorrow(storage);
  if (!entry) return null;
  return entry.dateKey === getLocalDateKey(date) ? entry : null;
}
