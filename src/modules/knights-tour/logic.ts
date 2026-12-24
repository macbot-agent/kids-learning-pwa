import type { Difficulty } from '../../core/activity';

export type BoardSize = 5 | 6 | 7 | 8 | 9 | 10;

export interface KnightPos {
  r: number;
  c: number;
}

export interface KnightCandidate extends KnightPos {
  degree: number;
}

export type VerifyStatus = 'checking' | 'feasible' | 'infeasible' | 'unknown';

export const BOARD_SIZES: readonly BoardSize[] = [5, 6, 7, 8, 9, 10];

export const KNIGHT_MOVES: readonly (readonly [number, number])[] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2]
];

export const SOLVER_NODE_CAP = 40000;
export const SOLVER_TIME_CAP_MS = 1200;

export function getBoardDifficulty(size: BoardSize): Difficulty {
  if (size === 5) return 'beginner';
  if (size <= 7) return 'standard';
  return 'challenge';
}

export function getBoardLabel(size: BoardSize): string {
  if (size === 5) return '5×5 입문';
  return `${size}×${size}`;
}

export function posKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function inBoard(size: number, r: number, c: number): boolean {
  return r >= 0 && r < size && c >= 0 && c < size;
}

export function getKnightNeighbors(size: number, r: number, c: number): KnightPos[] {
  const out: KnightPos[] = [];
  for (const [dr, dc] of KNIGHT_MOVES) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBoard(size, nr, nc)) {
      out.push({ r: nr, c: nc });
    }
  }
  return out;
}

/**
 * 현재 위치에서 갈 수 있는 미방문 칸과 각 칸의 Warnsdorff 차수(그 칸에서 이어지는 미방문 이동 수)를 계산한다.
 */
export function getKnightCandidates(
  size: number,
  path: readonly KnightPos[],
  visited: Readonly<Record<string, number>>
): KnightCandidate[] {
  if (path.length === 0) return [];
  const cur = path[path.length - 1];
  const nexts = getKnightNeighbors(size, cur.r, cur.c).filter(
    (p) => !visited[posKey(p.r, p.c)]
  );
  return nexts.map((p) => {
    const degree = getKnightNeighbors(size, p.r, p.c).filter(
      (q) => !visited[posKey(q.r, q.c)]
    ).length;
    return { ...p, degree };
  });
}

/**
 * 홀수 보드(5×5, 7×7, 9×9)에서 모서리와 다른 색(개수가 적은 색) 칸에서 출발하면
 * 색상 패리티 때문에 모든 칸을 방문하는 경로가 존재하지 않는다.
 */
export function isParityBadStart(size: number, path: readonly KnightPos[]): boolean {
  if (size % 2 === 0 || path.length === 0) return false;
  const start = path[0];
  return (start.r + start.c) % 2 === 1;
}

const neighborsCache = new Map<number, number[][]>();

export function buildNeighborsTable(size: number): number[][] {
  const cached = neighborsCache.get(size);
  if (cached) return cached;
  const nb: number[][] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const list: number[] = [];
      for (const [dr, dc] of KNIGHT_MOVES) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          list.push(nr * size + nc);
        }
      }
      nb.push(list);
    }
  }
  neighborsCache.set(size, nb);
  return nb;
}

export interface TourSolver {
  status: Exclude<VerifyStatus, 'checking'> | null;
  nodes: number;
  step: ((deadlineMs: number) => Exclude<VerifyStatus, 'checking'> | null) | null;
}

interface SolverFrame {
  head: number;
  covered: number;
  nexts: number[];
  pos: number;
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * 백트래킹 솔버: blocked(이미 방문한 칸)를 피해 start에서 시작해 남은 모든 칸을
 * 방문하는 경로가 존재하는지 판정한다.
 * Warnsdorff 순서 DFS + 가지치기(패리티, 차수 0/1 칸, 연결성, 강제 이동).
 * 상한(nodeCap)을 넘으면 'unknown'(판정 보류)을 반환해 거짓 추천을 방지한다.
 */
export function createTourSolver(
  n: number,
  nb: number[][],
  blocked: Uint8Array,
  start: number,
  nodeCap: number = SOLVER_NODE_CAP
): TourSolver {
  const total = n * n;
  let blockedCount = 0;
  for (let i = 0; i < total; i += 1) {
    if (blocked[i]) blockedCount += 1;
  }
  const target = total - blockedCount;
  const solver: TourSolver = { status: null, nodes: 0, step: null };

  if (target <= 0) {
    solver.status = 'infeasible';
    return solver;
  }

  // 패리티 검사: 색이 번갈아 나오므로 start 색이 ceil(target / 2)개여야 함
  const startColor = (Math.floor(start / n) + (start % n)) % 2;
  let startColorCount = 0;
  for (let i = 0; i < total; i += 1) {
    if (!blocked[i] && (Math.floor(i / n) + (i % n)) % 2 === startColor) {
      startColorCount += 1;
    }
  }
  if (startColorCount !== Math.ceil(target / 2)) {
    solver.status = 'infeasible';
    return solver;
  }
  if (target === 1) {
    solver.status = 'feasible';
    solver.nodes = 1;
    return solver;
  }

  const seen = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    if (blocked[i]) seen[i] = 1;
  }
  const stamp = new Int32Array(total);
  let stampVal = 0;
  const bfsStack = new Int32Array(total);
  const stack: SolverFrame[] = [];

  function analyze(head: number, remaining: number): number[] | null {
    const headNb = nb[head];
    let headMoves = 0;
    for (let j = 0; j < headNb.length; j += 1) {
      if (!seen[headNb[j]]) headMoves += 1;
    }
    if (headMoves === 0) return null;

    let deg1Avail = 0;
    let du1Count = 0;
    let du1NonHead = 0;
    let du1HeadCells: number[] | null = null;

    for (let cell = 0; cell < total; cell += 1) {
      if (seen[cell]) continue;
      const nbs = nb[cell];
      let du = 0;
      let headAdj = 0;
      for (let j = 0; j < nbs.length; j += 1) {
        const v = nbs[j];
        if (!seen[v]) du += 1;
        else if (v === head) headAdj = 1;
      }
      const avail = du + headAdj;
      if (avail === 0) return null;
      if (avail === 1) {
        deg1Avail += 1;
        if (deg1Avail > 1) return null;
        if (headAdj && du === 0 && remaining > 1) return null;
      }
      if (du === 1) {
        du1Count += 1;
        if (du1Count > 2) return null;
        if (headAdj) {
          if (!du1HeadCells) du1HeadCells = [];
          du1HeadCells.push(cell);
        } else {
          du1NonHead += 1;
          if (du1NonHead > 1) return null;
        }
      } else if (du === 0 && remaining > 1) {
        return null;
      }
    }

    // 연결성 검사: 남은 미방문 칸 전체가 head에서 도달 가능해야 함
    stampVal += 1;
    let sp = 0;
    let reached = 0;
    bfsStack[sp++] = head;
    stamp[head] = stampVal;
    while (sp > 0) {
      const u = bfsStack[--sp];
      const un = nb[u];
      for (let j = 0; j < un.length; j += 1) {
        const v = un[j];
        if (!seen[v] && stamp[v] !== stampVal) {
          stamp[v] = stampVal;
          bfsStack[sp++] = v;
          reached += 1;
        }
      }
    }
    if (reached !== remaining) return null;

    let forced: Record<number, number> | null = null;
    if (du1Count === 2) {
      if (!du1HeadCells || du1HeadCells.length === 0) return null;
      forced = {};
      for (let j = 0; j < du1HeadCells.length; j += 1) {
        forced[du1HeadCells[j]] = 1;
      }
    }

    const nexts: [number, number][] = [];
    for (let j = 0; j < headNb.length; j += 1) {
      const v = headNb[j];
      if (seen[v]) continue;
      if (forced && !forced[v]) continue;
      let deg = 0;
      const vn = nb[v];
      for (let k = 0; k < vn.length; k += 1) {
        if (!seen[vn[k]]) deg += 1;
      }
      if (deg === 0 && remaining > 1) continue;
      nexts.push([deg, v]);
    }
    nexts.sort((a, b) => a[0] - b[0]);
    return nexts.map((pair) => pair[1]);
  }

  solver.nodes = 1;
  seen[start] = 1;
  const rootNexts = analyze(start, target - 1);
  if (!rootNexts || rootNexts.length === 0) {
    solver.status = 'infeasible';
    return solver;
  }
  stack.push({ head: start, covered: 1, nexts: rootNexts, pos: 0 });

  solver.step = (deadlineMs: number) => {
    let iter = 0;
    while (stack.length > 0) {
      if (((++iter) & 255) === 0 && nowMs() >= deadlineMs) return null;
      const frame = stack[stack.length - 1];
      if (frame.pos < frame.nexts.length) {
        const v = frame.nexts[frame.pos++];
        solver.nodes += 1;
        if (solver.nodes > nodeCap) {
          solver.status = 'unknown';
          return solver.status;
        }
        const covered = frame.covered + 1;
        if (covered === target) {
          solver.status = 'feasible';
          return solver.status;
        }
        seen[v] = 1;
        const nexts = analyze(v, target - covered);
        if (!nexts || nexts.length === 0) {
          seen[v] = 0;
          continue;
        }
        stack.push({ head: v, covered, nexts, pos: 0 });
      } else {
        stack.pop();
        seen[frame.head] = 0;
      }
    }
    solver.status = 'infeasible';
    return solver.status;
  };

  return solver;
}

/**
 * 추천 칸 = 완주 검증(feasible)을 통과한 후보 중 Warnsdorff 차수가 최소인 칸(들).
 * 그보다 차수가 작거나 같은 후보가 아직 검증 중이면 추천을 확정하지 않는다.
 */
export function computeRecommendedCandidates(
  cands: readonly KnightCandidate[],
  results: Readonly<Record<string, VerifyStatus>>
): Record<string, boolean> {
  const feasible = cands.filter((p) => results[posKey(p.r, p.c)] === 'feasible');
  if (feasible.length === 0) return {};
  const minDeg = Math.min(...feasible.map((p) => p.degree));
  const pending = cands.some(
    (p) => p.degree <= minDeg && results[posKey(p.r, p.c)] === 'checking'
  );
  if (pending) return {};
  const out: Record<string, boolean> = {};
  for (const p of feasible) {
    if (p.degree === minDeg) {
      out[posKey(p.r, p.c)] = true;
    }
  }
  return out;
}

export function getKnightsTourHints(size: BoardSize): [string, string, string] {
  const parityTip =
    size % 2 === 1
      ? `${size}×${size} 보드는 홀수 크기예요. 모서리와 같은 색 칸에서 출발해야 모든 칸을 다 밟을 수 있어요! 가장자리와 구석 칸부터 먼저 챙겨보세요.`
      : `구석이나 가장자리 칸은 나중에 들어가기 어려워요. 가운데보다 바깥쪽 칸을 먼저 지나가면 막힐 가능성이 줄어들어요.`;

  return [
    parityTip,
    '보드에 각 후보 칸의 "이어지는 이동 수"가 켜졌어요! 갈 수 있는 길이 가장 적은 칸(작은 숫자)을 먼저 고르는 것이 워른스도르프(Warnsdorff) 전략이에요.',
    '완주 경로 검증이 켜졌어요! 초록 ✓는 완주 가능, 빨강 ✕는 막히는 길, 회색 ?는 판정 보류이며 노란 ★ 칸이 가장 안전한 추천 길이에요.'
  ];
}
