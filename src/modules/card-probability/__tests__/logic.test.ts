import { describe, expect, it } from 'vitest';
import {
  COMBINATORICS_PUZZLES,
  MINI_HAND_SPECS,
  MINI_TOTAL_HANDS,
  POKER_HAND_SPECS,
  POKER_TOTAL_HANDS,
  createMiniDeck,
  createStandardDeck,
  evaluateBuilderSelection,
  evaluateFiveCardHand,
  evaluateMiniHand,
  type MiniHandRank
} from '../logic';

describe('card-probability logic', () => {
  it('10장 미니 덱의 모든 3장 조합(120가지)을 전수 검사했을 때 이론 수치와 정확히 일치한다', () => {
    const deck = createMiniDeck();
    expect(deck).toHaveLength(10);

    const counts: Record<MiniHandRank, number> = {
      'mini-straight-flush': 0,
      'mini-flush': 0,
      'mini-straight': 0,
      'mini-one-pair': 0,
      'mini-high-card': 0
    };

    let total = 0;
    for (let i = 0; i < deck.length; i += 1) {
      for (let j = i + 1; j < deck.length; j += 1) {
        for (let k = j + 1; k < deck.length; k += 1) {
          const rank = evaluateMiniHand([deck[i], deck[j], deck[k]]);
          counts[rank] += 1;
          total += 1;
        }
      }
    }

    expect(total).toBe(MINI_TOTAL_HANDS);
    for (const spec of MINI_HAND_SPECS) {
      expect(counts[spec.id]).toBe(spec.exactCount);
    }
  });

  it('52장 표준 덱의 10가지 포커 족보 이론 경우의 수 합계가 C(52,5) = 2,598,960과 일치한다', () => {
    expect(createStandardDeck()).toHaveLength(52);
    const sum = POKER_HAND_SPECS.reduce((acc, s) => acc + s.exactCount, 0);
    expect(sum).toBe(POKER_TOTAL_HANDS);
  });

  it('10가지 포커 족보의 예시 카드를 모두 정확히 판별한다', () => {
    for (const spec of POKER_HAND_SPECS) {
      expect(evaluateFiveCardHand(spec.sampleCards)).toBe(spec.id);
    }
    // A-2-3-4-5 로우 스트레이트도 정확히 판별
    expect(
      evaluateFiveCardHand([
        { suit: 'S', rank: 1 },
        { suit: 'H', rank: 2 },
        { suit: 'D', rank: 3 },
        { suit: 'C', rank: 4 },
        { suit: 'S', rank: 5 }
      ])
    ).toBe('straight');
  });

  it('모든 경우의 수 조립 퍼즐의 정답 곱이 exactTotal과 일치한다', () => {
    for (const puzzle of COMBINATORICS_PUZZLES) {
      const selections: Record<string, number> = {};
      for (const step of puzzle.steps) {
        selections[step.id] = step.correctValue;
      }
      const res = evaluateBuilderSelection(puzzle, selections);
      expect(res.allSelected).toBe(true);
      expect(res.isCorrect).toBe(true);
      expect(res.currentProduct).toBe(puzzle.exactTotal);
    }
  });
});
