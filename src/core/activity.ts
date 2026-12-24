import type { ComponentType, LazyExoticComponent } from 'react';

export type Subject = 'math' | 'science' | 'philosophy' | 'reading' | 'creative';

export type InteractionType = 'puzzle' | 'simulation' | 'dilemma' | 'story' | 'creator';

export type OutcomeType = 'solved' | 'explored' | 'reflected';

export type Difficulty = 'beginner' | 'standard' | 'challenge' | 'custom';

export interface ActivityItem<TConfig = Record<string, unknown>> {
  id: string;
  module_id: string;
  title: string;
  difficulty: Difficulty;
  description: string;
  hints: [string, string, string];
  config: TConfig;
  is_custom?: boolean;
  created_at?: string;
}

export interface ActivityResult {
  id: string;
  child_label: string;
  module_id: string;
  subject: Subject;
  interaction_type: InteractionType;
  item_id?: string;
  outcome_type: OutcomeType;
  is_solved?: boolean;
  reflection_text?: string;
  attempts: number;
  duration_sec: number;
  /** 0: 힌트 미사용, 1: 힌트 1, 2: 힌트 2, 3: 풀이 */
  max_hint_level: number;
  detail_json?: Record<string, unknown>;
  finished_at: string;
}

export interface ActivityProps {
  store: ActivityStore;
  childLabel: string;
  onExit: () => void;
}

export type ModuleIconKey =
  | 'balance-scale'
  | 'nim-stones'
  | 'water-jug'
  | 'lever-balance'
  | 'thought-dilemma'
  | 'knights-tour'
  | 'market-limits'
  | 'card-probability'
  | 'prime-cipher';

export interface ActivityModule {
  id: string;
  title: string;
  subtitle: string;
  subject: Subject;
  interactionType: InteractionType;
  icon: ModuleIconKey;
  accentColor: string;
  badgeText: string;
  component: LazyExoticComponent<ComponentType<ActivityProps>>;
}

export interface ExportPayload {
  exported_at: string;
  app_version: string;
  child_label: string;
  results: ActivityResult[];
  custom_items: ActivityItem[];
  course?: Record<string, unknown>;
  intro_seen?: Record<string, boolean>;
  news_entries?: unknown[];
  hint_thoughts?: unknown[];
  show_tomorrow?: unknown;
}

export interface ActivityStore {
  saveResult(result: ActivityResult): Promise<void>;
  updateResult(
    resultId: string,
    patch: Partial<Pick<ActivityResult, 'outcome_type' | 'reflection_text' | 'detail_json'>>
  ): Promise<void>;
  getResults(moduleId?: string): Promise<ActivityResult[]>;
  saveCustomItem<TConfig = Record<string, unknown>>(item: ActivityItem<TConfig>): Promise<void>;
  getCustomItems<TConfig = Record<string, unknown>>(
    moduleId?: string
  ): Promise<ActivityItem<TConfig>[]>;
  deleteCustomItem(itemId: string): Promise<void>;
  exportAll(childLabel?: string): Promise<ExportPayload>;
}

export const SUBJECT_LABELS: Record<Subject, string> = {
  math: '수학 · 논리',
  science: '과학 · 탐구',
  philosophy: '철학 · 생각',
  reading: '읽기 · 문해',
  creative: '창의 · 만들기'
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: '입문',
  standard: '기본',
  challenge: '도전',
  custom: '내가 만든 문제'
};

export const DEFAULT_CHILD_LABEL = '둘째';
