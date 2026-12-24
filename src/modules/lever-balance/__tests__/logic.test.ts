import { describe, expect, it } from 'vitest';
import {
  calculateLeverTorque,
  generateLeverProblem,
  hasLeverSolution,
  isLeverPuzzleSolved
} from '../logic';

describe('lever-balance logic', () => {
  it('무게 × 거리 토크와 수평 상태를 정확히 계산한다', () => {
    const fixed = [{ mass: 2, position: -4 }]; // left torque = 8
    expect(calculateLeverTorque(fixed, [{ id: '1', mass: 4, position: 2 }]).status).toBe(
      'balanced'
    );
    expect(calculateLeverTorque(fixed, [{ id: '1', mass: 4, position: 1 }]).status).toBe(
      'left-down'
    );
    expect(calculateLeverTorque(fixed, [{ id: '1', mass: 4, position: 3 }]).status).toBe(
      'right-down'
    );
  });

  it('모든 추를 올려야 해결로 판정한다', () => {
    const fixed = [{ mass: 2, position: -4 }];
    expect(
      isLeverPuzzleSolved(fixed, [
        { id: '1', mass: 4, position: 2 },
        { id: '2', mass: 1, position: null }
      ])
    ).toBe(false);
    expect(isLeverPuzzleSolved(fixed, [{ id: '1', mass: 4, position: 2 }])).toBe(true);
  });

  it('해 존재 여부 판별 및 자동 생성 문제가 항상 해를 가진다', () => {
    expect(hasLeverSolution([{ mass: 2, position: -4 }], [4])).toBe(true);
    expect(hasLeverSolution([{ mass: 6, position: -5 }], [1])).toBe(false); // 30을 무게 1로 불가

    for (const tier of ['beginner', 'standard', 'challenge'] as const) {
      const prob = generateLeverProblem(tier, () => 0.4);
      expect(hasLeverSolution(prob.config.fixedWeights, prob.config.availableMasses)).toBe(true);
    }
  });
});
