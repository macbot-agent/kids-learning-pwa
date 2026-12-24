export const COURSE_STORAGE_KEY = 'learning_app.course.v1';
export const INTRO_SEEN_STORAGE_KEY = 'learning_app.intro_seen.v1';
export const NEWS_STORAGE_KEY = 'learning_app.news.v1';
export const HINT_THOUGHTS_STORAGE_KEY = 'learning_app.hint_thoughts.v1';

export type CourseStepKey = 'news' | 'curriculum' | 'explore';

export interface HintThoughtEntry {
  id: string;
  dateKey: string;
  moduleId: string;
  chip: string | null;
  note: string;
  createdAt: string;
}

export interface DayCourseProgress {
  dateKey: string;
  newsDone: boolean;
  curriculumDone: boolean;
  exploreDone: boolean;
  curriculumModuleId?: string;
  exploreModuleId?: string;
}

export interface CourseResumeState {
  dateKey: string;
  step: CourseStepKey;
  moduleId: string;
  title: string;
  updatedAt: string;
}

export interface CourseStorageData {
  days: Record<string, DayCourseProgress>;
  resume?: CourseResumeState | null;
}

export interface NewsJournalEntry {
  id: string;
  dateKey: string;
  articleId: string;
  title: string;
  selectedWords: string[];
  summary: string;
  question: string;
  finishedAt: string;
}

export interface WeekDayInfo {
  dateKey: string;
  weekdayLabel: string;
  dayOfMonth: number;
  isToday: boolean;
  isFuture: boolean;
  completedCount: number; // 0..2 (Phase B 전까지 2단계 코스)
  isAllDone: boolean;
}

/**
 * 요일별 기본 추천 탐구 모듈 (0=일, 1=월, ..., 6=토)
 * 아이가 로비에서 1탭으로 자유롭게 다른 모듈로 바꿀 수 있음
 * 2026-12-24 실사용: 아이가 스스로 하는 활동이 기사의 여행뿐이라
 * 당분간 기본 추천을 기사의 여행으로 고정한다. 목표 카드 반응을
 * 확인한 모듈부터 하나씩 요일 추천에 올린다.
 */
export const WEEKLY_EXPLORE_DEFAULTS: Record<number, string> = {
  1: 'knights-tour',
  2: 'knights-tour',
  3: 'knights-tour',
  4: 'knights-tour',
  5: 'knights-tour',
  6: 'knights-tour',
  0: 'knights-tour'
};

/**
 * Phase A 임시 교과 워밍업 추천 모듈 (Phase B에서 약수·배수 나무로 교체)
 */
export const WEEKLY_CURRICULUM_DEFAULTS: Record<number, string> = {
  1: 'water-jug',
  2: 'balance-scale',
  3: 'lever-balance',
  4: 'nim-stones',
  5: 'balance-scale',
  6: 'water-jug',
  0: 'lever-balance'
};

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultExploreModuleId(date: Date = new Date()): string {
  return WEEKLY_EXPLORE_DEFAULTS[date.getDay()] ?? 'balance-scale';
}

export function getDefaultCurriculumModuleId(date: Date = new Date()): string {
  return WEEKLY_CURRICULUM_DEFAULTS[date.getDay()] ?? 'water-jug';
}

export function createEmptyDayProgress(
  dateKey: string,
  date: Date = new Date()
): DayCourseProgress {
  return {
    dateKey,
    newsDone: false,
    curriculumDone: false,
    exploreDone: false,
    curriculumModuleId: getDefaultCurriculumModuleId(date),
    exploreModuleId: getDefaultExploreModuleId(date)
  };
}

/**
 * Phase B(소인수분해 나무) 전까지 코스는 2단계(오늘의 신문 + 오늘의 탐구)다.
 * 임시 교과 워밍업이 좋아하는 활동을 가로막지 않게 curriculumDone은 세지 않는다.
 * 순서는 강제하지 않는다. 어느 단계부터 해도 발자국이 채워진다.
 */
export function countCompletedSteps(day?: DayCourseProgress): number {
  if (!day) return 0;
  return (day.newsDone ? 1 : 0) + (day.exploreDone ? 1 : 0);
}

/**
 * 이번 주 월~일 7일 목록과 완료 발자국 계산 (연속 출석 압박 없음)
 */
export function getCurrentWeekDays(
  courseData: CourseStorageData,
  today: Date = new Date()
): WeekDayInfo[] {
  const todayKey = getLocalDateKey(today);
  const dayOfWeek = today.getDay(); // 0=일..6=토
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetToMonday);
  const result: WeekDayInfo[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = getLocalDateKey(d);
    const progress = courseData.days[key];
    const completedCount = countCompletedSteps(progress);
    result.push({
      dateKey: key,
      weekdayLabel: WEEKDAY_KO[d.getDay()],
      dayOfMonth: d.getDate(),
      isToday: key === todayKey,
      isFuture: key > todayKey,
      completedCount,
      isAllDone: completedCount === 2
    });
  }
  return result;
}

function getStorage(custom?: Storage | null): Storage | null {
  if (custom !== undefined) return custom;
  return typeof window !== 'undefined' ? window.localStorage : null;
}

export function loadCourseData(storage?: Storage | null): CourseStorageData {
  const s = getStorage(storage);
  if (!s) return { days: {}, resume: null };
  try {
    const raw = s.getItem(COURSE_STORAGE_KEY);
    if (!raw) return { days: {}, resume: null };
    const parsed = JSON.parse(raw) as Partial<CourseStorageData>;
    return {
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
      resume: parsed.resume ?? null
    };
  } catch {
    return { days: {}, resume: null };
  }
}

export function saveCourseData(data: CourseStorageData, storage?: Storage | null): void {
  const s = getStorage(storage);
  if (!s) return;
  s.setItem(COURSE_STORAGE_KEY, JSON.stringify(data));
}

export function getOrCreateTodayProgress(
  data: CourseStorageData,
  today: Date = new Date()
): DayCourseProgress {
  const key = getLocalDateKey(today);
  const existing = data.days[key];
  if (existing) {
    return {
      ...existing,
      curriculumModuleId: existing.curriculumModuleId ?? getDefaultCurriculumModuleId(today),
      exploreModuleId: existing.exploreModuleId ?? getDefaultExploreModuleId(today)
    };
  }
  return createEmptyDayProgress(key, today);
}

export function markCourseStepDone(
  step: CourseStepKey,
  date: Date = new Date(),
  storage?: Storage | null
): CourseStorageData {
  const data = loadCourseData(storage);
  const key = getLocalDateKey(date);
  const current = getOrCreateTodayProgress(data, date);
  const updated: DayCourseProgress = {
    ...current,
    newsDone: step === 'news' ? true : current.newsDone,
    curriculumDone: step === 'curriculum' ? true : current.curriculumDone,
    exploreDone: step === 'explore' ? true : current.exploreDone
  };
  const nextResume =
    data.resume && (data.resume.step === step || data.resume.dateKey < key) ? null : data.resume;
  const nextData: CourseStorageData = {
    days: {
      ...data.days,
      [key]: updated
    },
    resume: nextResume
  };
  saveCourseData(nextData, storage);
  return nextData;
}

export function setTodayExploreModule(
  moduleId: string,
  date: Date = new Date(),
  storage?: Storage | null
): CourseStorageData {
  const data = loadCourseData(storage);
  const key = getLocalDateKey(date);
  const current = getOrCreateTodayProgress(data, date);
  const nextData: CourseStorageData = {
    ...data,
    days: {
      ...data.days,
      [key]: {
        ...current,
        exploreModuleId: moduleId
      }
    }
  };
  saveCourseData(nextData, storage);
  return nextData;
}

export function saveCourseResume(
  resume: CourseResumeState | null,
  storage?: Storage | null
): CourseStorageData {
  const data = loadCourseData(storage);
  const nextData: CourseStorageData = {
    ...data,
    resume
  };
  saveCourseData(nextData, storage);
  return nextData;
}

export function loadIntroSeenMap(storage?: Storage | null): Record<string, boolean> {
  const s = getStorage(storage);
  if (!s) return {};
  try {
    const raw = s.getItem(INTRO_SEEN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function markIntroSeen(
  moduleId: string,
  storage?: Storage | null
): Record<string, boolean> {
  const current = loadIntroSeenMap(storage);
  const next = { ...current, [moduleId]: true };
  const s = getStorage(storage);
  if (s) {
    s.setItem(INTRO_SEEN_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

export function loadNewsEntries(storage?: Storage | null): NewsJournalEntry[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(NEWS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as NewsJournalEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveNewsEntry(
  entry: NewsJournalEntry,
  storage?: Storage | null
): NewsJournalEntry[] {
  const current = loadNewsEntries(storage);
  const filtered = current.filter(
    (item) => !(item.dateKey === entry.dateKey && item.articleId === entry.articleId)
  );
  const next = [entry, ...filtered];
  const s = getStorage(storage);
  if (s) {
    s.setItem(NEWS_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

export function loadHintThoughts(storage?: Storage | null): HintThoughtEntry[] {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(HINT_THOUGHTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as HintThoughtEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHintThought(
  entry: HintThoughtEntry,
  storage?: Storage | null
): HintThoughtEntry[] {
  const current = loadHintThoughts(storage);
  const next = [entry, ...current].slice(0, 200);
  const s = getStorage(storage);
  if (s) {
    s.setItem(HINT_THOUGHTS_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}
