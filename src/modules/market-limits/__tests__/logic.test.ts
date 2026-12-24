import { describe, expect, it } from 'vitest';
import {
  buildMarketLimitsOutcome,
  countMarketZones,
  getCounterQuestion,
  type MarketScenarioCard
} from '../logic';

const SAMPLE_CARD: MarketScenarioCard = {
  id: 'c1',
  title: '빠른 줄 티켓',
  priceTag: '+30,000원',
  description: '테스트 카드',
  counterQuestions: {
    ok: '일반 줄이 길어져도 괜찮을까요?',
    conditional: '하루 수량을 제한하면 공정할까요?',
    no: '급한 사람의 선택도 막아야 할까요?'
  }
};

describe('market-limits logic', () => {
  it('3개 가치 구역과 보관함의 카드 개수를 정확히 집계한다', () => {
    const counts = countMarketZones({
      c1: 'ok',
      c2: 'conditional',
      c3: 'no',
      c4: 'tray'
    });
    expect(counts).toEqual({ ok: 1, conditional: 1, no: 1, tray: 1, placedTotal: 3 });
  });

  it('놓인 구역에 맞는 반대 관점 질문을 반환하고 보관함이면 null을 반환한다', () => {
    expect(getCounterQuestion(SAMPLE_CARD, 'ok')).toBe('일반 줄이 길어져도 괜찮을까요?');
    expect(getCounterQuestion(SAMPLE_CARD, 'no')).toBe('급한 사람의 선택도 막아야 할까요?');
    expect(getCounterQuestion(SAMPLE_CARD, 'tray')).toBeNull();
  });

  it('정답 판정 없이 메모 유무에 따라 reflected 또는 explored로 기록한다', () => {
    const reflected = buildMarketLimitsOutcome({ c1: 'no' }, '공정성이 중요해요', 'ml-pack-1');
    expect(reflected.outcome_type).toBe('reflected');
    expect(reflected.is_solved).toBeUndefined();

    const explored = buildMarketLimitsOutcome({ c1: 'ok' }, '   ', 'ml-pack-1');
    expect(explored.outcome_type).toBe('explored');
    expect(explored.is_solved).toBeUndefined();
  });
});
