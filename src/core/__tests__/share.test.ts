import { describe, expect, it } from 'vitest';
import { getShowToday, getTomorrowDateKey, saveShowTomorrow } from '../share';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    }
  } as Storage;
}

describe('내일 친구에게 보여줄 것', () => {
  it('내일 날짜로 저장되고 그날에만 오늘 항목으로 보인다', () => {
    const storage = createMemoryStorage();
    const today = new Date(2026, 11, 25);
    const saved = saveShowTomorrow('오늘의 신문: 슈퍼문', today, storage);
    expect(saved.dateKey).toBe('2026-12-26');
    expect(getTomorrowDateKey(today)).toBe('2026-12-26');
    expect(getShowToday(today, storage)).toBeNull();
    expect(getShowToday(new Date(2026, 11, 26), storage)?.text).toBe('오늘의 신문: 슈퍼문');
    expect(getShowToday(new Date(2026, 11, 27), storage)).toBeNull();
  });
});
