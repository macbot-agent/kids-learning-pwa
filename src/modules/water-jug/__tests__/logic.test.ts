import { describe, expect, it } from 'vitest';
import {
  applyWaterJugAction,
  generateWaterJugProblem,
  isWaterJugSolvable,
  solveWaterJugBFS
} from '../logic';

describe('water-jug logic', () => {
  it('최대공약수 조건으로 풀 수 있는 문제와 없는 문제를 정확히 판별한다', () => {
    expect(isWaterJugSolvable(3, 5, 4)).toBe(true);
    expect(isWaterJugSolvable(4, 6, 3)).toBe(false); // 짝수 두 개로 홀수 불가
    expect(isWaterJugSolvable(3, 5, 6)).toBe(false); // 최대 용량 초과
  });

  it('BFS로 최소 이동 횟수와 실제 유효한 해 경로를 계산한다', () => {
    const res2 = solveWaterJugBFS(3, 5, 2);
    expect(res2.solvable).toBe(true);
    expect(res2.minSteps).toBe(2);

    const res4 = solveWaterJugBFS(3, 5, 4);
    expect(res4.solvable).toBe(true);
    expect(res4.minSteps).toBe(6);

    // 실제 경로를 따라갔을 때 4L에 도달하는지 검증
    let state = { a: 0, b: 0 };
    for (const act of res4.samplePath) {
      state = applyWaterJugAction(state, act, 3, 5);
    }
    expect(state.a === 4 || state.b === 4).toBe(true);
  });

  it('난이도별 자동 생성 문제는 항상 풀 수 있는 조합만 반환한다', () => {
    for (const tier of ['beginner', 'standard', 'challenge'] as const) {
      const prob = generateWaterJugProblem(tier, undefined, () => 0.3);
      const solved = solveWaterJugBFS(prob.config.capA, prob.config.capB, prob.config.target);
      expect(solved.solvable).toBe(true);
      expect(solved.minSteps).toBeGreaterThanOrEqual(2);
    }
  });
});
