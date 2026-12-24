import {
  DEFAULT_CHILD_LABEL,
  type ActivityItem,
  type ActivityResult,
  type ActivityStore,
  type ExportPayload
} from './activity';
import {
  loadCourseData,
  loadHintThoughts,
  loadIntroSeenMap,
  loadNewsEntries
} from './course';
import { loadShowTomorrow } from './share';

export const RESULTS_STORAGE_KEY = 'learning_app.results.v1';
export const CUSTOM_ITEMS_STORAGE_KEY = 'learning_app.custom_items.v1';
export const APP_VERSION = '0.10.0';

function safeParseArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export class LocalActivityStore implements ActivityStore {
  private readonly storage: Storage | null;

  constructor(storage?: Storage) {
    this.storage = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  }

  async saveResult(result: ActivityResult): Promise<void> {
    if (!this.storage) return;
    const current = safeParseArray<ActivityResult>(this.storage.getItem(RESULTS_STORAGE_KEY));
    current.push(result);
    this.storage.setItem(RESULTS_STORAGE_KEY, JSON.stringify(current));
  }

  async updateResult(
    resultId: string,
    patch: Partial<Pick<ActivityResult, 'outcome_type' | 'reflection_text' | 'detail_json'>>
  ): Promise<void> {
    if (!this.storage) return;
    const current = safeParseArray<ActivityResult>(this.storage.getItem(RESULTS_STORAGE_KEY));
    const idx = current.findIndex((item) => item.id === resultId);
    if (idx < 0) return;
    current[idx] = {
      ...current[idx],
      ...patch
    };
    this.storage.setItem(RESULTS_STORAGE_KEY, JSON.stringify(current));
  }

  async getResults(moduleId?: string): Promise<ActivityResult[]> {
    if (!this.storage) return [];
    const all = safeParseArray<ActivityResult>(this.storage.getItem(RESULTS_STORAGE_KEY));
    return moduleId ? all.filter((item) => item.module_id === moduleId) : all;
  }

  async saveCustomItem<TConfig = Record<string, unknown>>(
    item: ActivityItem<TConfig>
  ): Promise<void> {
    if (!this.storage) return;
    const current = safeParseArray<ActivityItem>(this.storage.getItem(CUSTOM_ITEMS_STORAGE_KEY));
    const idx = current.findIndex((existing) => existing.id === item.id);
    const normalized: ActivityItem = {
      ...(item as ActivityItem),
      is_custom: true,
      created_at: item.created_at ?? new Date().toISOString()
    };
    if (idx >= 0) {
      current[idx] = normalized;
    } else {
      current.unshift(normalized);
    }
    this.storage.setItem(CUSTOM_ITEMS_STORAGE_KEY, JSON.stringify(current));
  }

  async getCustomItems<TConfig = Record<string, unknown>>(
    moduleId?: string
  ): Promise<ActivityItem<TConfig>[]> {
    if (!this.storage) return [];
    const all = safeParseArray<ActivityItem<TConfig>>(
      this.storage.getItem(CUSTOM_ITEMS_STORAGE_KEY)
    );
    return moduleId ? all.filter((item) => item.module_id === moduleId) : all;
  }

  async deleteCustomItem(itemId: string): Promise<void> {
    if (!this.storage) return;
    const current = safeParseArray<ActivityItem>(this.storage.getItem(CUSTOM_ITEMS_STORAGE_KEY));
    const next = current.filter((item) => item.id !== itemId);
    this.storage.setItem(CUSTOM_ITEMS_STORAGE_KEY, JSON.stringify(next));
  }

  async exportAll(childLabel = DEFAULT_CHILD_LABEL): Promise<ExportPayload> {
    const [results, custom_items] = await Promise.all([
      this.getResults(),
      this.getCustomItems()
    ]);
    const course = loadCourseData(this.storage);
    const intro_seen = loadIntroSeenMap(this.storage);
    const news_entries = loadNewsEntries(this.storage);
    const hint_thoughts = loadHintThoughts(this.storage);
    const show_tomorrow = loadShowTomorrow(this.storage);
    return {
      exported_at: new Date().toISOString(),
      app_version: APP_VERSION,
      child_label: childLabel,
      results,
      custom_items,
      course: course as unknown as Record<string, unknown>,
      intro_seen,
      news_entries,
      hint_thoughts,
      show_tomorrow
    };
  }
}

export const localActivityStore = new LocalActivityStore();

export function createResultId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${randomPart}`;
}
