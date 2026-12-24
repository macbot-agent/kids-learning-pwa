import { describe, expect, it } from 'vitest';
import {
  buildCustomBalanceHints,
  canSubmitBalanceGuess,
  checkBalanceGuess,
  generateBalanceProblem,
  getMinWeighings,
  MAX_WRONG_BALANCE_GUESSES,
  validateWeighingSelection,
  weighCoins,
  type BalanceScaleConfig
} from '../logic';

describe('balance-scale logic', () => {
  describe('getMinWeighings', () => {
    it('방향 인지(가벼움/무거움) 모드에서 최소 측정 횟수를 정확히 계산한다', () => {
      expect(getMinWeighings(3, 'lighter')).toBe(1);
      expect(getMinWeighings(6, 'lighter')).toBe(2);
      expect(getMinWeighings(8, 'lighter')).toBe(2);
      expect(getMinWeighings(9, 'heavier')).toBe(2);
      expect(getMinWeighings(10, 'lighter')).toBe(3);
      expect(getMinWeighings(12, 'heavier')).toBe(3);
    });

    it('방향 미인지(unknown) 모드에서 8개~12개 기준 최소 3회 측정을 반환한다', () => {
      expect(getMinWeighings(3, 'unknown')).toBe(2);
      expect(getMinWeighings(4, 'unknown')).toBe(2);
      expect(getMinWeighings(6, 'unknown')).toBe(3);
      expect(getMinWeighings(8, 'unknown')).toBe(3);
      expect(getMinWeighings(12, 'unknown')).toBe(3);
    });
  });

  describe('weighCoins', () => {
    const lighterConfig: BalanceScaleConfig = {
      coinCount: 8,
      fakeIndex: 2,
      weightMode: 'lighter'
    };

    it('가짜 동전이 더 가벼울 때 반대쪽이 더 무겁다고 판정한다', () => {
      expect(weighCoins([1, 2, 3], [4, 5, 6], lighterConfig)).toBe('right-heavier');
      expect(weighCoins([4, 5, 6], [1, 2, 3], lighterConfig)).toBe('left-heavier');
      expect(weighCoins([1, 3, 4], [5, 6, 7], lighterConfig)).toBe('balanced');
    });

    it('가짜 동전이 더 무거울 때 해당 쪽이 더 무겁다고 판정한다', () => {
      const heavierConfig: BalanceScaleConfig = {
        coinCount: 9,
        fakeIndex: 7,
        weightMode: 'heavier'
      };
      expect(weighCoins([1, 2, 3], [7, 8, 9], heavierConfig)).toBe('right-heavier');
      expect(weighCoins([7], [1], heavierConfig)).toBe('left-heavier');
      expect(weighCoins([1, 2], [3, 4], heavierConfig)).toBe('balanced');
    });

    it('방향 미인지(unknown) 모드에서는 actualDirection을 따른다', () => {
      const unknownHeavier: BalanceScaleConfig = {
        coinCount: 8,
        fakeIndex: 5,
        weightMode: 'unknown',
        actualDirection: 'heavier'
      };
      expect(weighCoins([4, 5, 6], [1, 2, 3], unknownHeavier)).toBe('left-heavier');

      const unknownLighter: BalanceScaleConfig = {
        coinCount: 8,
        fakeIndex: 5,
        weightMode: 'unknown',
        actualDirection: 'lighter'
      };
      expect(weighCoins([4, 5, 6], [1, 2, 3], unknownLighter)).toBe('right-heavier');
    });

    it('양쪽 동전 수가 다르면 개수가 많은 쪽이 무겁게 판정된다', () => {
      expect(weighCoins([1, 2], [3], lighterConfig)).toBe('left-heavier');
    });
  });

  describe('validateWeighingSelection & checkBalanceGuess', () => {
    it('빈 접시나 중복 동전, requireEqualCount 위반을 거부한다', () => {
      expect(validateWeighingSelection([], [1], 8).valid).toBe(false);
      expect(validateWeighingSelection([1, 2], [2, 3], 8).valid).toBe(false);
      expect(validateWeighingSelection([1, 9], [2, 3], 8).valid).toBe(false);
      expect(validateWeighingSelection([1, 2], [3], 8, { requireEqualCount: true }).valid).toBe(
        false
      );
      expect(
        validateWeighingSelection([1, 2, 3], [4, 5, 6], 8, { requireEqualCount: true }).valid
      ).toBe(true);
    });

    it('정답 판정이 방향 인지/미인지 모드에서 정확히 동작하며 방향 미선택 시 오답 처리한다', () => {
      const cfg: BalanceScaleConfig = {
        coinCount: 8,
        fakeIndex: 5,
        weightMode: 'unknown',
        actualDirection: 'heavier'
      };
      expect(checkBalanceGuess(5, cfg, 'heavier').isCorrect).toBe(true);
      expect(checkBalanceGuess(5, cfg, 'lighter').isCorrect).toBe(false);
      expect(checkBalanceGuess(5, cfg, undefined).isCorrect).toBe(false);
      expect(checkBalanceGuess(3, cfg, 'heavier').isCorrect).toBe(false);
    });
  });

  describe('측정 0회 방지, 오답 제한 및 커스텀 힌트 비노출', () => {
    it('측정 0회일 때는 정답 제출을 허용하지 않는다', () => {
      const res = canSubmitBalanceGuess(0, 0);
      expect(res.allowed).toBe(false);
      expect(res.reason).toContain('한 번 이상');
    });

    it('1회 이상 측정 후 오답 제한 미만일 때만 제출을 허용한다', () => {
      expect(canSubmitBalanceGuess(1, 0).allowed).toBe(true);
      expect(canSubmitBalanceGuess(1, MAX_WRONG_BALANCE_GUESSES - 1).allowed).toBe(true);
      expect(canSubmitBalanceGuess(2, MAX_WRONG_BALANCE_GUESSES).allowed).toBe(false);
    });

    it('직접 만든 문제의 3단계 힌트는 가짜 동전 번호를 노출하지 않고 전략과 최소 횟수만 안내한다', () => {
      const hintsLighter = buildCustomBalanceHints(8, 'lighter');
      const hintsUnknown = buildCustomBalanceHints(8, 'unknown');

      expect(hintsLighter).toHaveLength(3);
      expect(hintsLighter[2]).toContain('최소 2번');
      expect(hintsUnknown[2]).toContain('최소 3번');

      // 특정 동전 번호 표현(예: "5번)")이 포함되지 않아야 함
      for (const hint of [...hintsLighter, ...hintsUnknown]) {
        expect(hint).not.toMatch(/\(\d+번\)/);
      }
    });

    it('난이도별 자동 문제 생성기가 직전 가짜 동전 중복을 피하고 유효한 문제를 생성한다', () => {
      const p1 = generateBalanceProblem('beginner', 1, () => 0);
      expect(p1.config.fakeIndex).not.toBe(1);
      expect(p1.config.fakeIndex).toBeGreaterThanOrEqual(1);
      expect(p1.config.fakeIndex).toBeLessThanOrEqual(p1.config.coinCount);

      const pChallenge = generateBalanceProblem('challenge', undefined, () => 0.5);
      expect(pChallenge.config.weightMode).toBe('unknown');
      expect(['lighter', 'heavier']).toContain(pChallenge.config.actualDirection);
    });
  });
});
