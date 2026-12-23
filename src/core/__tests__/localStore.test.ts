import { describe, expect, it } from 'vitest';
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
      return map.has(key) ? (map.get(key) ?? null) : null;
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

describe('LocalActivityStore (님 게임 패배 즉시 저장 및 회고 업데이트)', () => {
  it('패배 세션을 먼저 저장한 뒤 회고 메모를 입력하면 outcome_type과 reflection_text를 업데이트한다', async () => {
    const store = new LocalActivityStore(createMemoryStorage());

    await store.saveResult({
      id: 'nim_lost_1',
      child_label: '둘째',
      module_id: 'nim-stones',
      subject: 'math',
      interaction_type: 'puzzle',
      item_id: 'nim-standard-2',
      outcome_type: 'solved',
      is_solved: false,
      attempts: 1,
      duration_sec: 42,
      max_hint_level: 1,
      detail_json: { winner: 'computer', mode: 'ai-challenge' },
      finished_at: '2026-12-23T08:00:00.000Z'
    });

    // 로비 이탈 등 회고 없이 종료되어도 패배 기록이 유지됨
    const beforeReflection = await store.getResults('nim-stones');
    expect(beforeReflection).toHaveLength(1);
    expect(beforeReflection[0].is_solved).toBe(false);
    expect(beforeReflection[0].outcome_type).toBe('solved');

    // 회고 메모 입력 시 동일 세션 업데이트
    await store.updateResult('nim_lost_1', {
      outcome_type: 'reflected',
      reflection_text: '4의 배수를 먼저 남겼어야 했어요'
    });

    const afterReflection = await store.getResults('nim-stones');
    expect(afterReflection).toHaveLength(1);
    expect(afterReflection[0].outcome_type).toBe('reflected');
    expect(afterReflection[0].reflection_text).toBe('4의 배수를 먼저 남겼어야 했어요');
    expect(afterReflection[0].is_solved).toBe(false);
  });

  it('2인 모드는 outcome_type: explored와 is_solved 미설정으로 분리 저장된다', async () => {
    const store = new LocalActivityStore(createMemoryStorage());

    await store.saveResult({
      id: 'nim_2p_1',
      child_label: '둘째',
      module_id: 'nim-stones',
      subject: 'math',
      interaction_type: 'puzzle',
      item_id: 'nim-custom-1',
      outcome_type: 'explored',
      attempts: 1,
      duration_sec: 65,
      max_hint_level: 0,
      detail_json: { winner: 'player2', winner_label: '플레이어 2', mode: 'two-player' },
      finished_at: '2026-12-23T08:05:00.000Z'
    });

    const saved = await store.getResults('nim-stones');
    expect(saved[0].outcome_type).toBe('explored');
    expect(saved[0].is_solved).toBeUndefined();
    expect(saved[0].detail_json?.winner).toBe('player2');
  });
});
