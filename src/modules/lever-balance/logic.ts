export interface FixedWeight {
  mass: number;
  position: number; // -5..-1 (left) or 1..5 (right)
}

export interface PlacedWeight {
  id: string;
  mass: number;
  position: number | null; // null = tray
}

export interface LeverConfig {
  fixedWeights: FixedWeight[];
  availableMasses: number[];
}

export type LeverTier = 'beginner' | 'standard' | 'challenge';

export const LEVER_POSITIONS = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5] as const;

export function calculateLeverTorque(
  fixedWeights: FixedWeight[],
  placedWeights: PlacedWeight[]
): {
  leftTorque: number;
  rightTorque: number;
  netTorque: number;
  status: 'left-down' | 'right-down' | 'balanced';
  tiltDeg: number;
} {
  let leftTorque = 0;
  let rightTorque = 0;

  const add = (mass: number, pos: number) => {
    if (pos < 0) {
      leftTorque += mass * Math.abs(pos);
    } else if (pos > 0) {
      rightTorque += mass * pos;
    }
  };

  for (const w of fixedWeights) {
    add(w.mass, w.position);
  }
  for (const w of placedWeights) {
    if (w.position !== null) {
      add(w.mass, w.position);
    }
  }

  const netTorque = rightTorque - leftTorque;
  const status = netTorque < 0 ? 'left-down' : netTorque > 0 ? 'right-down' : 'balanced';
  const tiltDeg = netTorque === 0 ? 0 : Math.max(-13, Math.min(13, netTorque * 1.1));

  return { leftTorque, rightTorque, netTorque, status, tiltDeg };
}

export function isLeverPuzzleSolved(
  fixedWeights: FixedWeight[],
  placedWeights: PlacedWeight[]
): boolean {
  if (placedWeights.length === 0) return false;
  const allPlaced = placedWeights.every((w) => w.position !== null);
  if (!allPlaced) return false;
  return calculateLeverTorque(fixedWeights, placedWeights).netTorque === 0;
}

/**
 * 주어진 고정 추와 배치할 추 목록으로 모든 추를 빈 눈금에 올려 수평을 맞출 수 있는지 검증한다.
 */
export function hasLeverSolution(
  fixedWeights: FixedWeight[],
  availableMasses: number[]
): boolean {
  if (availableMasses.length === 0) return false;

  const occupied = new Set<number>(fixedWeights.map((w) => w.position));
  const freePositions = LEVER_POSITIONS.filter((p) => !occupied.has(p));
  if (freePositions.length < availableMasses.length) return false;

  const baseTorque = fixedWeights.reduce((acc, w) => acc + w.mass * w.position, 0);

  const used = new Set<number>();
  const dfs = (idx: number, currentNet: number): boolean => {
    if (idx === availableMasses.length) {
      return currentNet === 0;
    }
    const mass = availableMasses[idx];
    for (const pos of freePositions) {
      if (used.has(pos)) continue;
      used.add(pos);
      if (dfs(idx + 1, currentNet + mass * pos)) {
        return true;
      }
      used.delete(pos);
    }
    return false;
  };

  return dfs(0, baseTorque);
}

export function buildLeverHints(
  fixedWeights: FixedWeight[],
  availableMasses: number[]
): [string, string, string] {
  const baseLeft = fixedWeights
    .filter((w) => w.position < 0)
    .reduce((s, w) => s + w.mass * Math.abs(w.position), 0);
  const baseRight = fixedWeights
    .filter((w) => w.position > 0)
    .reduce((s, w) => s + w.mass * w.position, 0);
  const diff = Math.abs(baseLeft - baseRight);

  return [
    '지레의 힘은 (추의 무게 × 중심에서의 거리)로 정해져요. 무거운 추는 가까이, 가벼운 추는 멀리 놓아 보세요.',
    diff > 0
      ? `고정된 추의 힘 차이는 ${diff}예요. 남은 추(${availableMasses.join(', ')})를 이용해 양쪽 (무게 × 거리) 합이 같아지게 맞춰 보세요.`
      : '양쪽에 놓을 추를 나누어 (무게 × 거리) 합이 똑같아지도록 눈금을 골라보세요.',
    '오른쪽 안내의 "무게 × 거리 보기"를 켜고, 왼쪽 합과 오른쪽 합이 정확히 0 차이로 같아지는 눈금 조합을 찾아보세요!'
  ];
}

export function generateLeverProblem(
  tier: LeverTier,
  rng: () => number = Math.random
): {
  id: string;
  title: string;
  difficulty: LeverTier;
  description: string;
  hints: [string, string, string];
  config: LeverConfig;
} {
  const massPool = [1, 2, 3, 4, 5, 6];
  const pickMass = () => massPool[Math.floor(rng() * massPool.length)];
  const pickPos = (exclude: Set<number>, side?: 'left' | 'right'): number => {
    const pool = LEVER_POSITIONS.filter((p) => {
      if (exclude.has(p)) return false;
      if (side === 'left') return p < 0;
      if (side === 'right') return p > 0;
      return true;
    });
    return pool[Math.floor(rng() * pool.length)];
  };

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const used = new Set<number>();
    const fixedWeights: FixedWeight[] = [];
    const availableMasses: number[] = [];

    if (tier === 'beginner') {
      // 고정 추 1개(왼쪽) + 맞출 추 1개(오른쪽 해 존재)
      const fMass = pickMass();
      const fPos = pickPos(used, 'left');
      used.add(fPos);
      fixedWeights.push({ mass: fMass, position: fPos });

      const targetTorque = fMass * Math.abs(fPos);
      const validPairs: { mass: number; pos: number }[] = [];
      for (const m of massPool) {
        for (const p of [1, 2, 3, 4, 5]) {
          if (m * p === targetTorque && (m !== fMass || p !== Math.abs(fPos))) {
            validPairs.push({ mass: m, pos: p });
          }
        }
      }
      if (validPairs.length > 0) {
        const chosen = validPairs[Math.floor(rng() * validPairs.length)];
        availableMasses.push(chosen.mass);
      }
    } else {
      // 기본: 놓을 추 2개, 도전: 놓을 추 2~3개
      const fixedCount = tier === 'standard' ? 1 : 2;
      const availCount = tier === 'standard' ? 2 : 3;

      for (let i = 0; i < fixedCount; i += 1) {
        const pos = pickPos(used, i === 0 ? 'left' : undefined);
        used.add(pos);
        fixedWeights.push({ mass: pickMass(), position: pos });
      }
      for (let i = 0; i < availCount; i += 1) {
        availableMasses.push(pickMass());
      }
    }

    if (availableMasses.length > 0 && hasLeverSolution(fixedWeights, availableMasses)) {
      const tierLabel = tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전';
      return {
        id: `lv-gen-${tier}-${Date.now()}`,
        title: `새 문제 · ${tierLabel} (추 ${availableMasses.length}개)`,
        difficulty: tier,
        description: `자동 생성된 지레 퍼즐이에요! 아래 추 ${availableMasses.length}개를 모두 눈금에 올려 수평을 맞춰보세요.`,
        hints: buildLeverHints(fixedWeights, availableMasses),
        config: { fixedWeights, availableMasses }
      };
    }
  }

  // 안전한 폴백
  const fallback: LeverConfig = {
    fixedWeights: [{ mass: 4, position: -3 }],
    availableMasses: [2, 2]
  };
  return {
    id: `lv-gen-${tier}-${Date.now()}`,
    title: '새 문제 · 지레 균형',
    difficulty: tier,
    description: '아래 추를 모두 눈금에 올려 지레의 수평을 맞춰보세요!',
    hints: buildLeverHints(fallback.fixedWeights, fallback.availableMasses),
    config: fallback
  };
}
