export type WeightMode = 'lighter' | 'heavier' | 'unknown';
export type ActualDirection = 'lighter' | 'heavier';
export type ScaleOutcome = 'left-heavier' | 'right-heavier' | 'balanced';

export interface BalanceScaleConfig {
  coinCount: number;
  fakeIndex: number; // 1-based (1..coinCount)
  weightMode: WeightMode;
  actualDirection?: ActualDirection;
}

export interface WeighingRecord {
  step: number;
  left: number[];
  right: number[];
  outcome: ScaleOutcome;
}

export function getActualDirection(config: BalanceScaleConfig): ActualDirection {
  if (config.weightMode === 'lighter') return 'lighter';
  if (config.weightMode === 'heavier') return 'heavier';
  return config.actualDirection ?? 'lighter';
}

/**
 * 정보이론적 최소 측정 횟수를 계산한다.
 * - 방향 인지(lighter/heavier): ceil(log3(N)) -> 8개: 2회, 9개: 2회, 12개: 3회
 * - 방향 미인지(unknown): N개 중 가짜 동전 1개 식별 최소 횟수 -> 8개: 3회, 12개: 3회
 */
export function getMinWeighings(coinCount: number, weightMode: WeightMode): number {
  if (coinCount <= 1) return 0;

  if (weightMode === 'unknown') {
    if (coinCount === 2) {
      // 2개만 있고 기준 동전이 없으면 방향 미인지 상태에서 가짜 식별 불가
      return 2;
    }
    const targetStates = 2 * coinCount + 1;
    let weighings = 0;
    let capacity = 1;
    while (capacity < targetStates) {
      capacity *= 3;
      weighings += 1;
    }
    return weighings;
  }

  let weighings = 0;
  let capacity = 1;
  while (capacity < coinCount) {
    capacity *= 3;
    weighings += 1;
  }
  return weighings;
}

export function validateWeighingSelection(
  leftCoins: number[],
  rightCoins: number[],
  coinCount: number,
  options?: { requireEqualCount?: boolean }
): { valid: boolean; reason?: string } {
  if (leftCoins.length === 0 || rightCoins.length === 0) {
    return { valid: false, reason: '양쪽 접시에 동전을 1개 이상 올려주세요.' };
  }

  if (options?.requireEqualCount && leftCoins.length !== rightCoins.length) {
    return {
      valid: false,
      reason: `양쪽 접시에 같은 개수의 동전을 올려주세요. (현재 왼쪽 ${leftCoins.length}개, 오른쪽 ${rightCoins.length}개)`
    };
  }

  const seen = new Set<number>();
  for (const coin of [...leftCoins, ...rightCoins]) {
    if (!Number.isInteger(coin) || coin < 1 || coin > coinCount) {
      return { valid: false, reason: '올바르지 않은 동전 번호입니다.' };
    }
    if (seen.has(coin)) {
      return { valid: false, reason: '같은 동전을 중복해서 올릴 수 없어요.' };
    }
    seen.add(coin);
  }

  return { valid: true };
}

export const MAX_WRONG_BALANCE_GUESSES = 3;

export function canSubmitBalanceGuess(
  weighingCount: number,
  wrongAttempts: number,
  maxWrongAttempts = MAX_WRONG_BALANCE_GUESSES
): { allowed: boolean; reason?: string } {
  if (weighingCount < 1) {
    return { allowed: false, reason: '먼저 저울로 한 번 이상 재어보세요.' };
  }
  if (wrongAttempts >= maxWrongAttempts) {
    return {
      allowed: false,
      reason: `${maxWrongAttempts}번 추측했지만 아직 못 찾았어요. 오른쪽 힌트를 보거나 처음부터 다시 도전해 볼까요?`
    };
  }
  return { allowed: true };
}

export function buildCustomBalanceHints(
  coinCount: number,
  weightMode: WeightMode
): [string, string, string] {
  const minW = getMinWeighings(coinCount, weightMode);
  return [
    '동전을 세 묶음으로 나누어 첫 측정을 해보면 후보가 빠르게 줄어들어요.',
    weightMode === 'unknown'
      ? '수평이 나온 접시의 동전들은 모두 진짜 동전이에요. 진짜 동전을 기준으로 삼아 보세요.'
      : '올려놓지 않은 나머지 묶음에도 가짜 동전이 있을 수 있다는 점을 기억하세요!',
    `동전을 세 묶음으로 나누어 먼저 비교해 보면 최소 ${minW}번 만에 가짜 동전을 찾을 수 있어요.`
  ];
}

export function weighCoins(
  leftCoins: number[],
  rightCoins: number[],
  config: BalanceScaleConfig
): ScaleOutcome {
  const validation = validateWeighingSelection(leftCoins, rightCoins, config.coinCount);
  if (!validation.valid) {
    throw new Error(validation.reason ?? 'Invalid weighing selection');
  }

  const direction = getActualDirection(config);
  const fakeWeight = direction === 'lighter' ? 9 : 11;
  const normalWeight = 10;

  const weightOf = (coins: number[]) =>
    coins.reduce((sum, coin) => sum + (coin === config.fakeIndex ? fakeWeight : normalWeight), 0);

  const leftWeight = weightOf(leftCoins);
  const rightWeight = weightOf(rightCoins);

  if (leftWeight > rightWeight) return 'left-heavier';
  if (rightWeight > leftWeight) return 'right-heavier';
  return 'balanced';
}

export function checkBalanceGuess(
  guessedCoin: number,
  config: BalanceScaleConfig,
  guessedDirection?: ActualDirection
): {
  isCorrect: boolean;
  coinCorrect: boolean;
  directionCorrect: boolean;
} {
  const coinCorrect = guessedCoin === config.fakeIndex;
  const actualDir = getActualDirection(config);
  const directionCorrect =
    config.weightMode !== 'unknown'
      ? true
      : guessedDirection !== undefined && guessedDirection === actualDir;

  return {
    isCorrect: coinCorrect && directionCorrect,
    coinCorrect,
    directionCorrect
  };
}

export function describeOutcome(outcome: ScaleOutcome): string {
  switch (outcome) {
    case 'left-heavier':
      return '왼쪽이 더 무거워요';
    case 'right-heavier':
      return '오른쪽이 더 무거워요';
    case 'balanced':
      return '양쪽이 수평이에요';
  }
}

export type BalanceTier = 'beginner' | 'standard' | 'challenge';

export function generateBalanceProblem(
  tier: BalanceTier,
  prevFakeIndex?: number,
  rng: () => number = Math.random
): {
  id: string;
  title: string;
  difficulty: BalanceTier;
  description: string;
  hints: [string, string, string];
  config: BalanceScaleConfig;
} {
  const coinChoices =
    tier === 'beginner' ? [6, 7, 8] : tier === 'standard' ? [8, 9] : [8, 9, 10, 12];
  const coinCount = coinChoices[Math.floor(rng() * coinChoices.length)];

  let fakeIndex = Math.floor(rng() * coinCount) + 1;
  if (prevFakeIndex !== undefined && coinCount > 1 && fakeIndex === prevFakeIndex) {
    fakeIndex = (fakeIndex % coinCount) + 1;
  }

  let weightMode: WeightMode;
  let actualDirection: ActualDirection | undefined;
  if (tier === 'challenge') {
    weightMode = 'unknown';
    actualDirection = rng() < 0.5 ? 'lighter' : 'heavier';
  } else {
    weightMode = rng() < 0.5 ? 'lighter' : 'heavier';
  }

  const minW = getMinWeighings(coinCount, weightMode);
  const modeDesc =
    weightMode === 'lighter'
      ? '진짜보다 가벼운'
      : weightMode === 'heavier'
      ? '진짜보다 무거운'
      : '가벼운지 무거운지 모르는';
  const tierLabel = tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전';

  return {
    id: `bs-gen-${tier}-${coinCount}-${Date.now()}`,
    title: `새 문제 · ${tierLabel} (${coinCount}개)`,
    difficulty: tier,
    description: `자동 생성된 문제예요! 동전 ${coinCount}개 중 ${modeDesc} 가짜 동전 1개를 최소 ${minW}번 안에 찾아보세요.`,
    hints: buildCustomBalanceHints(coinCount, weightMode),
    config: {
      coinCount,
      fakeIndex,
      weightMode,
      actualDirection
    }
  };
}
