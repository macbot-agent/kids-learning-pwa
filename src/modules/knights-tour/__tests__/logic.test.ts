import { describe, expect, it } from 'vitest';
import {
  buildNeighborsTable,
  computeRecommendedCandidates,
  createTourSolver,
  getKnightCandidates,
  getKnightNeighbors,
  isParityBadStart,
  posKey,
  type KnightCandidate,
  type VerifyStatus
} from '../logic';

function runSolverToCompletion(
  size: number,
  blockedCells: [number, number][],
  start: [number, number]
) {
  const nb = buildNeighborsTable(size);
  const blocked = new Uint8Array(size * size);
  for (const [r, c] of blockedCells) {
    blocked[r * size + c] = 1;
  }
  const solver = createTourSolver(size, nb, blocked, start[0] * size + start[1], 40000);
  if (!solver.status && solver.step) {
    solver.step(Date.now() + 5000);
  }
  return solver.status;
}

describe('knights-tour logic', () => {
  it('기사는 보드 안에서 L자(2칸+1칸)로만 이동한다', () => {
    // 5x5 모서리 (0,0)에서는 (1,2), (2,1) 2곳만 이동 가능
    expect(getKnightNeighbors(5, 0, 0)).toHaveLength(2);
    // 5x5 중앙 (2,2)에서는 8곳 모두 이동 가능
    expect(getKnightNeighbors(5, 2, 2)).toHaveLength(8);
  });

  it('홀수 보드(5×5, 7×7)에서는 모서리와 다른 색 출발을 패리티 불가로 판별한다', () => {
    expect(isParityBadStart(5, [{ r: 0, c: 0 }])).toBe(false);
    expect(isParityBadStart(5, [{ r: 0, c: 1 }])).toBe(true);
    expect(isParityBadStart(7, [{ r: 2, c: 3 }])).toBe(true);
    // 짝수 보드는 어느 칸에서 출발해도 패리티 오류가 아니다
    expect(isParityBadStart(6, [{ r: 0, c: 1 }])).toBe(false);
    expect(isParityBadStart(8, [{ r: 0, c: 1 }])).toBe(false);
  });

  it('입문 5×5 보드에서 모서리 출발은 완주 가능, 인접 칸 출발은 완주 불가능으로 검증한다', () => {
    expect(runSolverToCompletion(5, [], [0, 0])).toBe('feasible');
    expect(runSolverToCompletion(5, [], [0, 1])).toBe('infeasible');
  });

  it('6×6 보드에서 모서리 출발은 완주 가능으로 검증한다', () => {
    expect(runSolverToCompletion(6, [], [0, 0])).toBe('feasible');
  });

  it('후보 차수(Warnsdorff)와 추천 칸 계산이 검증 완료 조건을 지킨다', () => {
    const path = [{ r: 0, c: 0 }];
    const visited = { [posKey(0, 0)]: 1 };
    const cands = getKnightCandidates(5, path, visited);
    expect(cands).toHaveLength(2);

    const mockCands: KnightCandidate[] = [
      { r: 1, c: 2, degree: 4 },
      { r: 2, c: 1, degree: 3 },
      { r: 3, c: 3, degree: 2 }
    ];
    // 더 낮은 차수(degree=2)가 아직 checking 중이면 degree=3이 feasible이어도 추천 보류
    const partialResults: Record<string, VerifyStatus> = {
      '1,2': 'feasible',
      '2,1': 'feasible',
      '3,3': 'checking'
    };
    expect(computeRecommendedCandidates(mockCands, partialResults)).toEqual({});

    // degree=2가 infeasible로 확정되면 degree=3이 추천된다
    const finalResults: Record<string, VerifyStatus> = {
      '1,2': 'feasible',
      '2,1': 'feasible',
      '3,3': 'infeasible'
    };
    expect(computeRecommendedCandidates(mockCands, finalResults)).toEqual({ '2,1': true });
  });
});
