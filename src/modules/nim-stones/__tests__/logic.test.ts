import { describe, expect, it } from 'vitest';
import {
  applyNimMove,
  chooseComputerMove,
  generateNimProblem,
  getOptimalNimMove,
  getStoneVisualGroups,
  isValidNimMove,
  isWinningPosition
} from '../logic';

describe('nim-stones logic (Normal play, single pile)', () => {
  describe('isValidNimMove & applyNimMove', () => {
    it('1~maxTake 범위와 남은 돌 개수 내에서만 유효하다', () => {
      expect(isValidNimMove(15, 1, 3)).toBe(true);
      expect(isValidNimMove(15, 3, 3)).toBe(true);
      expect(isValidNimMove(15, 0, 3)).toBe(false);
      expect(isValidNimMove(15, 4, 3)).toBe(false);
      expect(isValidNimMove(2, 3, 3)).toBe(false);
      expect(isValidNimMove(2, 2, 3)).toBe(true);
    });

    it('마지막 돌을 가져가면 승리(isWinningMove: true)로 판정한다', () => {
      expect(applyNimMove(15, 3, 3)).toEqual({ nextRemaining: 12, isWinningMove: false });
      expect(applyNimMove(3, 3, 3)).toEqual({ nextRemaining: 0, isWinningMove: true });
      expect(applyNimMove(1, 1, 3)).toEqual({ nextRemaining: 0, isWinningMove: true });
    });
  });

  describe('필승 전략 (getOptimalNimMove & isWinningPosition)', () => {
    it('기본 규칙(1~3개)에서 4의 배수는 불리한 위치, 그 외는 필승 위치이다', () => {
      expect(isWinningPosition(15, 3)).toBe(true);
      expect(isWinningPosition(12, 3)).toBe(false);
      expect(isWinningPosition(8, 3)).toBe(false);
      expect(isWinningPosition(4, 3)).toBe(false);
      expect(isWinningPosition(1, 3)).toBe(true);
    });

    it('유리한 위치에서 항상 (maxTake + 1)의 배수를 남기는 수를 반환한다', () => {
      expect(getOptimalNimMove(15, 3)).toBe(3); // 12 남김
      expect(getOptimalNimMove(14, 3)).toBe(2); // 12 남김
      expect(getOptimalNimMove(13, 3)).toBe(1); // 12 남김
      expect(getOptimalNimMove(22, 4)).toBe(2); // 20 (5의 배수) 남김
    });
  });

  describe('AI 전략 (chooseComputerMove)', () => {
    it('도전 AI는 유리한 위치에서 항상 필승수를 두고 끝까지 이긴다', () => {
      // 15개 시작, 도전 AI가 선공이면 어떤 플레이어 응수에도 항상 AI 승리
      const playAllBranches = (remaining: number, isAiTurn: boolean): boolean => {
        if (remaining === 0) {
          // 직전 턴 플레이어가 승리했으므로, 현재 턴이 AI라면 플레이어 승(false), 현재 턴이 플레이어라면 AI 승(true)
          return !isAiTurn;
        }
        if (isAiTurn) {
          const move = chooseComputerMove(remaining, 3, 'ai-challenge', () => 0);
          return playAllBranches(remaining - move, false);
        }
        // 플레이어의 모든 가능한 응수(1~3)에 대해 AI가 이겨야 함
        const maxAllowed = Math.min(3, remaining);
        for (let take = 1; take <= maxAllowed; take += 1) {
          if (!playAllBranches(remaining - take, true)) {
            return false;
          }
        }
        return true;
      };

      expect(playAllBranches(15, true)).toBe(true);
      expect(playAllBranches(11, true)).toBe(true);
    });

    it('입문 AI도 항상 유효한 범위의 수를 반환하며 마지막 돌은 가져간다', () => {
      expect(chooseComputerMove(2, 3, 'ai-beginner', () => 0.9)).toBe(2);
      const move = chooseComputerMove(15, 3, 'ai-beginner', () => 0.9);
      expect(isValidNimMove(15, move, 3)).toBe(true);
    });
  });

  describe('getStoneVisualGroups', () => {
    it('15개(maxTake=3)일 때 앞 12개는 4개씩 3묶음, 뒤 3개는 나머지로 분류한다', () => {
      const groups = getStoneVisualGroups(15, 3);
      expect(groups).toHaveLength(15);
      expect(groups.filter((s) => !s.isRemainder)).toHaveLength(12);
      expect(groups.filter((s) => s.isRemainder)).toHaveLength(3);
      expect(groups[0]).toEqual({ index: 1, groupIndex: 0, isRemainder: false });
      expect(groups[11]).toEqual({ index: 12, groupIndex: 2, isRemainder: false });
      expect(groups[12]).toEqual({ index: 13, groupIndex: 3, isRemainder: true });
    });
  });

  describe('generateNimProblem', () => {
    it('입문/기본/도전 난이도별로 항상 선공 필승 가능한 유효한 판을 생성한다', () => {
      for (const tier of ['beginner', 'standard', 'challenge'] as const) {
        const problem = generateNimProblem(tier, 15, () => 0.42);
        const { initialStones, maxTake } = problem.config;
        expect(initialStones).toBeGreaterThanOrEqual(11);
        expect(maxTake).toBeGreaterThanOrEqual(3);
        expect(initialStones % (maxTake + 1)).not.toBe(0);
        expect(isWinningPosition(initialStones, maxTake)).toBe(true);
        expect(problem.hints).toHaveLength(3);
      }
    });
  });
});
