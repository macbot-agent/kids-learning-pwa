export interface WaterJugConfig {
  capA: number;
  capB: number;
  target: number;
}

export interface WaterJugState {
  a: number;
  b: number;
}

export type WaterJugAction =
  | 'fill-a'
  | 'fill-b'
  | 'empty-a'
  | 'empty-b'
  | 'pour-a-to-b'
  | 'pour-b-to-a';

export type WaterJugTier = 'beginner' | 'standard' | 'challenge';

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function isWaterJugSolvable(capA: number, capB: number, target: number): boolean {
  if (!Number.isInteger(capA) || !Number.isInteger(capB) || !Number.isInteger(target)) {
    return false;
  }
  if (capA <= 0 || capB <= 0 || target <= 0) return false;
  if (target > Math.max(capA, capB)) return false;
  return target % gcd(capA, capB) === 0;
}

export function applyWaterJugAction(
  state: WaterJugState,
  action: WaterJugAction,
  capA: number,
  capB: number
): WaterJugState {
  switch (action) {
    case 'fill-a':
      return { a: capA, b: state.b };
    case 'fill-b':
      return { a: state.a, b: capB };
    case 'empty-a':
      return { a: 0, b: state.b };
    case 'empty-b':
      return { a: state.a, b: 0 };
    case 'pour-a-to-b': {
      const moved = Math.min(state.a, capB - state.b);
      return { a: state.a - moved, b: state.b + moved };
    }
    case 'pour-b-to-a': {
      const moved = Math.min(state.b, capA - state.a);
      return { a: state.a + moved, b: state.b - moved };
    }
  }
}

export function isWaterJugSolved(state: WaterJugState, target: number): boolean {
  return state.a === target || state.b === target;
}

const ALL_ACTIONS: WaterJugAction[] = [
  'fill-a',
  'fill-b',
  'empty-a',
  'empty-b',
  'pour-a-to-b',
  'pour-b-to-a'
];

export function solveWaterJugBFS(
  capA: number,
  capB: number,
  target: number
): { solvable: boolean; minSteps: number; samplePath: WaterJugAction[] } {
  if (!isWaterJugSolvable(capA, capB, target)) {
    return { solvable: false, minSteps: -1, samplePath: [] };
  }

  const startKey = '0,0';
  const visited = new Set<string>([startKey]);
  const queue: { state: WaterJugState; path: WaterJugAction[] }[] = [
    { state: { a: 0, b: 0 }, path: [] }
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (isWaterJugSolved(current.state, target)) {
      return { solvable: true, minSteps: current.path.length, samplePath: current.path };
    }

    for (const action of ALL_ACTIONS) {
      const next = applyWaterJugAction(current.state, action, capA, capB);
      const key = `${next.a},${next.b}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ state: next, path: [...current.path, action] });
      }
    }
  }

  return { solvable: false, minSteps: -1, samplePath: [] };
}

export function describeWaterJugAction(action: WaterJugAction, capA: number, capB: number): string {
  switch (action) {
    case 'fill-a':
      return `A(${capA}L) 가득 채우기`;
    case 'fill-b':
      return `B(${capB}L) 가득 채우기`;
    case 'empty-a':
      return `A(${capA}L) 비우기`;
    case 'empty-b':
      return `B(${capB}L) 비우기`;
    case 'pour-a-to-b':
      return `A → B로 붓기`;
    case 'pour-b-to-a':
      return `B → A로 붓기`;
  }
}

export function buildWaterJugHints(
  capA: number,
  capB: number,
  target: number
): [string, string, string] {
  const { minSteps, samplePath } = solveWaterJugBFS(capA, capB, target);
  const firstStepText =
    samplePath.length > 0 ? describeWaterJugAction(samplePath[0], capA, capB) : '큰 물통부터 채우기';
  return [
    `두 물통의 용량 차이(${Math.abs(capB - capA)}L)를 먼저 만들어 보세요.`,
    `첫 단계로 '${firstStepText}'부터 시작해 다른 물통으로 부어보면 새로운 양이 만들어져요.`,
    `한쪽 물통을 채워 다른 쪽으로 붓고, 가득 차면 비우는 과정을 반복하면 최소 ${minSteps}번 만에 ${target}L를 만들 수 있어요.`
  ];
}

export function generateWaterJugProblem(
  tier: WaterJugTier,
  prevKey?: string,
  rng: () => number = Math.random
): {
  id: string;
  title: string;
  difficulty: WaterJugTier;
  description: string;
  hints: [string, string, string];
  config: WaterJugConfig;
} {
  const candidates: (WaterJugConfig & { minSteps: number })[] = [];
  const [minStepBound, maxStepBound] =
    tier === 'beginner' ? [2, 4] : tier === 'standard' ? [5, 6] : [7, 10];

  for (let capA = 2; capA <= 7; capA += 1) {
    for (let capB = capA + 1; capB <= 10; capB += 1) {
      for (let target = 1; target < capB; target += 1) {
        if (target === capA) continue;
        const solved = solveWaterJugBFS(capA, capB, target);
        if (solved.solvable && solved.minSteps >= minStepBound && solved.minSteps <= maxStepBound) {
          candidates.push({ capA, capB, target, minSteps: solved.minSteps });
        }
      }
    }
  }

  const filtered =
    prevKey && candidates.length > 1
      ? candidates.filter((c) => `${c.capA}-${c.capB}-${c.target}` !== prevKey)
      : candidates;
  const pick = filtered[Math.floor(rng() * filtered.length)] ?? {
    capA: 3,
    capB: 5,
    target: 4,
    minSteps: 6
  };
  const tierLabel = tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전';

  return {
    id: `wj-gen-${tier}-${pick.capA}-${pick.capB}-${pick.target}-${Date.now()}`,
    title: `새 문제 · ${tierLabel} (${pick.capA}L, ${pick.capB}L → ${pick.target}L)`,
    difficulty: tier,
    description: `눈금 없는 ${pick.capA}L와 ${pick.capB}L 물통으로 정확히 ${pick.target}L를 만들어 보세요! (최소 ${pick.minSteps}번 이동)`,
    hints: buildWaterJugHints(pick.capA, pick.capB, pick.target),
    config: { capA: pick.capA, capB: pick.capB, target: pick.target }
  };
}
