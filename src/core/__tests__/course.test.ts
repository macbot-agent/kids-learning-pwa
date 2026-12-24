import { describe, expect, it } from 'vitest';
import {
  countCompletedSteps,
  getCurrentWeekDays,
  getDefaultExploreModuleId,
  getLocalDateKey,
  loadCourseData,
  loadHintThoughts,
  loadIntroSeenMap,
  loadNewsEntries,
  markCourseStepDone,
  markIntroSeen,
  saveCourseResume,
  saveHintThought,
  saveNewsEntry,
  setTodayExploreModule
} from '../course';
import { getTodayPilotArticle } from '../../components/DailyNewsModal';
import { LocalActivityStore } from '../localStore';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    }
  };
}

describe('오늘의 코스 · 주간 지도 · 신문 기록 저장소', () => {
  it('날짜별 3단계 코스 완료 및 어제/오늘 이어하기 해제를 정확히 처리한다', () => {
    const storage = createMemoryStorage();
    const day = new Date(2026, 11, 24); // 2026-12-24 (목)
    const key = getLocalDateKey(day);
    expect(key).toBe('2026-12-24');
    expect(getDefaultExploreModuleId(day)).toBe('knights-tour');

    saveCourseResume(
      {
        dateKey: key,
        step: 'explore',
        moduleId: 'water-jug',
        title: '물통 옮겨 담기',
        updatedAt: '2026-12-24T05:00:00.000Z'
      },
      storage
    );
    expect(loadCourseData(storage).resume?.moduleId).toBe('water-jug');

    const afterNews = markCourseStepDone('news', day, storage);
    expect(countCompletedSteps(afterNews.days[key])).toBe(1);
    expect(afterNews.resume?.step).toBe('explore');

    const afterExplore = markCourseStepDone('explore', day, storage);
    expect(countCompletedSteps(afterExplore.days[key])).toBe(2);
    expect(afterExplore.resume).toBeNull();

    // 어제 날짜의 이어하기 배너가 남아 있을 때 오늘 코스를 완료하면 정리된다
    saveCourseResume(
      {
        dateKey: '2026-12-23',
        step: 'explore',
        moduleId: 'balance-scale',
        title: '양팔저울 추리',
        updatedAt: '2026-12-23T08:00:00.000Z'
      },
      storage
    );
    const afterNextDayDone = markCourseStepDone('curriculum', day, storage);
    expect(afterNextDayDone.resume).toBeNull();
  });

  it('오늘의 탐구 모듈을 1탭으로 교체하고 주간 지도를 월~일 7일로 계산한다', () => {
    const storage = createMemoryStorage();
    const thursday = new Date(2026, 11, 24); // 목요일
    const updated = setTodayExploreModule('knights-tour', thursday, storage);
    expect(updated.days['2026-12-24'].exploreModuleId).toBe('knights-tour');

    markCourseStepDone('news', thursday, storage);
    markCourseStepDone('curriculum', thursday, storage);
    const allDone = markCourseStepDone('explore', thursday, storage);

    const week = getCurrentWeekDays(allDone, thursday);
    expect(week).toHaveLength(7);
    expect(week[0].weekdayLabel).toBe('월');
    expect(week[6].weekdayLabel).toBe('일');
    const todayNode = week.find((d) => d.isToday);
    expect(todayNode?.dateKey).toBe('2026-12-24');
    expect(todayNode?.isAllDone).toBe(true);
    expect(todayNode?.completedCount).toBe(2);
  });

  it('목표 카드 확인 여부, 신문 기록, 힌트 생각 기록이 부모용 JSON 내보내기에 함께 포함된다', async () => {
    const storage = createMemoryStorage();
    markIntroSeen('balance-scale', storage);
    expect(loadIntroSeenMap(storage)['balance-scale']).toBe(true);

    saveNewsEntry(
      {
        id: 'news_2026-12-24_pilot-news-01',
        dateKey: '2026-12-24',
        articleId: 'pilot-news-01',
        title: '달 남극 기사',
        selectedWords: ['달 남극', '영구 그늘'],
        summary: '달 남극에 얼음이 있다.',
        question: '얼음을 어떻게 녹일까?',
        finishedAt: '2026-12-24T06:00:00.000Z'
      },
      storage
    );
    expect(loadNewsEntries(storage)).toHaveLength(1);

    saveHintThought(
      {
        id: 'ht_1',
        dateKey: '2026-12-24',
        moduleId: 'balance-scale',
        chip: '규칙을 찾다가 헷갈렸어요',
        note: '3개씩 나누는 게 헷갈림',
        createdAt: '2026-12-24T06:10:00.000Z'
      },
      storage
    );
    expect(loadHintThoughts(storage)).toHaveLength(1);

    const store = new LocalActivityStore(storage);
    const exported = await store.exportAll('둘째');
    expect(exported.intro_seen?.['balance-scale']).toBe(true);
    expect(exported.news_entries).toHaveLength(1);
    expect(exported.hint_thoughts).toHaveLength(1);
    expect(exported.course).toBeDefined();
  });

  it('날짜(dateKey)가 지정된 오늘의 신문 카드는 해당 날짜에 최우선으로 선택된다', () => {
    const xmasEve = new Date(2026, 11, 24);
    const article = getTodayPilotArticle(xmasEve);
    expect(article.id).toBe('pilot-news-00-supermoon');
  });
});
