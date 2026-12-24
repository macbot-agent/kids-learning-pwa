export type NimMode = 'ai-beginner' | 'ai-challenge' | 'two-player';
export type TurnActor = 'player' | 'computer' | 'player1' | 'player2';

export interface NimConfig {
  initialStones: number; // 10..30 (기본 15)
  maxTake: number; // 2..5 (기본 3)
  mode: NimMode;
  firstTurn?: 'player' | 'computer';
}

export interface StoneVisualInfo {
  index: number; // 1-based from left
  groupIndex: number; // 0-based group index
  isRemainder: boolean; // true if part of the extra stones above a multiple of (maxTake + 1)
}

export function getGroupSize(maxTake: number): number {
  return maxTake + 1;
}

export function isValidNimMove(
  remainingStones: number,
  take: number,
  maxTake: number
): boolean {
  if (!Number.isInteger(take) || !Number.isInteger(remainingStones) || !Number.isInteger(maxTake)) {
    return false;
  }
  if (remainingStones <= 0 || maxTake < 1) return false;
  return take >= 1 && take <= Math.min(maxTake, remainingStones);
}

/**
 * Normal play 규칙: 마지막 돌을 가져가는 사람이 승리한다.
 */
export function applyNimMove(
  remainingStones: number,
  take: number,
  maxTake: number
): { nextRemaining: number; isWinningMove: boolean } {
  if (!isValidNimMove(remainingStones, take, maxTake)) {
    throw new Error(`Invalid nim move: take=${take}, remaining=${remainingStones}, maxTake=${maxTake}`);
  }
  const nextRemaining = remainingStones - take;
  return {
    nextRemaining,
    isWinningMove: nextRemaining === 0
  };
}

/**
 * Normal play 1줄 님 게임에서 현재 턴 플레이어가 필승 위치인지 판별한다.
 * (maxTake + 1)의 배수가 아니면 필승 위치이다.
 */
export function isWinningPosition(remainingStones: number, maxTake: number): boolean {
  if (remainingStones <= 0) return false;
  return remainingStones % getGroupSize(maxTake) !== 0;
}

/**
 * 필승 전략에 따른 최적의 가져가기 개수를 반환한다.
 * 이미 (maxTake + 1)의 배수(불리한 위치)이면 1을 반환한다.
 */
export function getOptimalNimMove(remainingStones: number, maxTake: number): number {
  if (remainingStones <= 0) {
    throw new Error('No stones remaining');
  }
  const remainder = remainingStones % getGroupSize(maxTake);
  if (remainder > 0) {
    return remainder;
  }
  return 1;
}

/**
 * 컴퓨터 AI의 수를 결정한다.
 * - ai-challenge: 필승 전략을 완벽하게 수행 (유리한 위치에서 항상 (maxTake + 1)의 배수를 남김)
 * - ai-beginner: 일부 실수를 섞어 초등학생이 규칙을 발견할 수 있게 유도
 */
export function chooseComputerMove(
  remainingStones: number,
  maxTake: number,
  mode: 'ai-beginner' | 'ai-challenge',
  rng: () => number = Math.random
): number {
  if (remainingStones <= 0) {
    throw new Error('No stones remaining');
  }
  const maxAllowed = Math.min(maxTake, remainingStones);

  // 남은 돌을 한 번에 다 가져갈 수 있으면 승리 마무리
  if (remainingStones <= maxTake) {
    return remainingStones;
  }

  const optimal = getOptimalNimMove(remainingStones, maxTake);

  if (mode === 'ai-challenge') {
    if (isWinningPosition(remainingStones, maxTake)) {
      return optimal;
    }
    // 불리한 위치에서는 1..maxAllowed 중 랜덤하게 선택
    return Math.floor(rng() * maxAllowed) + 1;
  }

  // ai-beginner: 약 35% 확률로만 최적수, 나머지는 랜덤 수 선택
  if (rng() < 0.35 && isWinningPosition(remainingStones, maxTake)) {
    return optimal;
  }
  return Math.floor(rng() * maxAllowed) + 1;
}

/**
 * 시각적 힌트용: 남은 돌을 (maxTake + 1)개 묶음과 나머지 돌로 분류한다.
 */
export function getStoneVisualGroups(
  remainingStones: number,
  maxTake: number
): StoneVisualInfo[] {
  const groupSize = getGroupSize(maxTake);
  const fullGroupCount = Math.floor(remainingStones / groupSize);
  const fullBoundary = fullGroupCount * groupSize;

  const list: StoneVisualInfo[] = [];
  for (let i = 1; i <= remainingStones; i += 1) {
    if (i <= fullBoundary) {
      list.push({
        index: i,
        groupIndex: Math.floor((i - 1) / groupSize),
        isRemainder: false
      });
    } else {
      list.push({
        index: i,
        groupIndex: fullGroupCount,
        isRemainder: true
      });
    }
  }
  return list;
}

export type NimTier = 'beginner' | 'standard' | 'challenge';

/**
 * 플레이어 선공 기준 공정한 필승 위치(initialStones % (maxTake + 1) !== 0)만 생성한다.
 */
export function generateNimProblem(
  tier: NimTier,
  prevStones?: number,
  rng: () => number = Math.random
): {
  id: string;
  title: string;
  difficulty: NimTier;
  description: string;
  hints: [string, string, string];
  config: NimConfig;
} {
  const maxTakeChoices = tier === 'challenge' ? [3, 4, 5] : [3];
  const maxTake = maxTakeChoices[Math.floor(rng() * maxTakeChoices.length)];
  const groupSize = getGroupSize(maxTake);

  const [minStones, maxStones] =
    tier === 'beginner' ? [11, 17] : tier === 'standard' ? [14, 21] : [18, 27];

  const validStones: number[] = [];
  for (let n = minStones; n <= maxStones; n += 1) {
    if (n % groupSize !== 0) {
      validStones.push(n);
    }
  }

  const filtered =
    prevStones !== undefined && validStones.length > 1
      ? validStones.filter((n) => n !== prevStones)
      : validStones;

  const initialStones = filtered[Math.floor(rng() * filtered.length)];
  const firstOptimal = initialStones % groupSize;
  const targetMultiple = initialStones - firstOptimal;
  const mode: 'ai-beginner' | 'ai-challenge' = tier === 'beginner' ? 'ai-beginner' : 'ai-challenge';
  const tierLabel = tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전';

  return {
    id: `nim-gen-${tier}-${initialStones}-${maxTake}-${Date.now()}`,
    title: `새 판 · ${tierLabel} (돌 ${initialStones}개)`,
    difficulty: tier,
    description: `자동 생성된 대결이에요! 바둑돌 ${initialStones}개에서 한 턴에 1~${maxTake}개씩 가져가 마지막 돌을 차지해 보세요.`,
    hints: [
      `한 턴에 1~${maxTake}개 가져갈 수 있으니 ${groupSize}개씩 묶어서 생각해 보세요.`,
      `${initialStones}개에서 ${groupSize}의 배수인 ${targetMultiple}개를 남기면 주도권을 잡을 수 있어요.`,
      `첫 턴에 ${firstOptimal}개를 가져가 ${targetMultiple}개를 남긴 뒤, 매 턴 상대가 가져간 수와 합쳐 ${groupSize}개가 되게 맞추면 반드시 승리합니다!`
    ],
    config: {
      initialStones,
      maxTake,
      mode,
      firstTurn: 'player'
    }
  };
}
