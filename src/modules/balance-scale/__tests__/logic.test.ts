import { describe, expect, it } from 'vitest';
import {
  checkBalanceGuess,
  getMinWeighings,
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
    it('빈 접시나 중복 동전을 거부한다', () => {
      expect(validateWeighingSelection([], [1], 8).valid).toBe(false);
      expect(validateWeighingSelection([1, 2], [2, 3], 8).valid).toBe(false);
      expect(validateWeighingSelection([1, 9], [2, 3], 8).valid).toBe(false);
      expect(validateWeighingSelection([1, 2, 3], [4, 5, 6], 8).valid).toBe(true);
    });

    it('정답 판정이 방향 인지/미인지 모드에서 정확히 동작한다', () => {
      const cfg: BalanceScaleConfig = {
        coinCount: 8,
        fakeIndex: 5,
        weightMode: 'unknown',
        actualDirection: 'heavier'
      };
      expect(checkBalanceGuess(5, cfg, 'heavier').isCorrect).toBe(true);
      expect(checkBalanceGuess(5, cfg, 'lighter').isCorrect).toBe(false);
      expect(checkBalanceGuess(3, cfg, 'heavier').isCorrect).toBe(false);
    });
  });
});
