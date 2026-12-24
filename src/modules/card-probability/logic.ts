export type Suit = 'S' | 'H' | 'D' | 'C';

export interface PlayingCard {
  suit: Suit;
  rank: number; // 1(A) .. 13(K)
}

export const SUIT_SYMBOLS: Record<Suit, string> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣'
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

export function formatRank(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

// ============================================================
// 1. 미니 덱 (무늬 2종 × 숫자 1~5 = 10장, 3장 뽑기 → C(10,3) = 120)
// ============================================================
export type MiniHandRank =
  | 'mini-straight-flush'
  | 'mini-flush'
  | 'mini-straight'
  | 'mini-one-pair'
  | 'mini-high-card';

export interface MiniHandSpec {
  id: MiniHandRank;
  label: string;
  exactCount: number;
  formulaText: string;
  sampleCards: PlayingCard[];
}

export const MINI_TOTAL_HANDS = 120; // C(10, 3)

export const MINI_HAND_SPECS: readonly MiniHandSpec[] = [
  {
    id: 'mini-straight-flush',
    label: '미니 스트레이트 플러시',
    exactCount: 6,
    formulaText: '무늬 2 × 연속 시작(1·2·3) 3 = 6가지',
    sampleCards: [
      { suit: 'S', rank: 2 },
      { suit: 'S', rank: 3 },
      { suit: 'S', rank: 4 }
    ]
  },
  {
    id: 'mini-flush',
    label: '미니 플러시 (스플 제외)',
    exactCount: 14,
    formulaText: '무늬 2 × C(5,3) 10 − 스플 6 = 14가지',
    sampleCards: [
      { suit: 'H', rank: 1 },
      { suit: 'H', rank: 3 },
      { suit: 'H', rank: 5 }
    ]
  },
  {
    id: 'mini-straight',
    label: '미니 스트레이트 (스플 제외)',
    exactCount: 18,
    formulaText: '연속 3 × 무늬 조합(2³=8) − 스플 6 = 18가지',
    sampleCards: [
      { suit: 'S', rank: 3 },
      { suit: 'H', rank: 4 },
      { suit: 'S', rank: 5 }
    ]
  },
  {
    id: 'mini-one-pair',
    label: '미니 원페어',
    exactCount: 40,
    formulaText: '짝 숫자 5 × 남은 숫자 4 × 무늬 2 = 40가지',
    sampleCards: [
      { suit: 'S', rank: 4 },
      { suit: 'H', rank: 4 },
      { suit: 'S', rank: 2 }
    ]
  },
  {
    id: 'mini-high-card',
    label: '하이카드 (아무 족보 없음)',
    exactCount: 42,
    formulaText: '전체 120 − 나머지 78 = 42가지',
    sampleCards: [
      { suit: 'S', rank: 1 },
      { suit: 'H', rank: 3 },
      { suit: 'S', rank: 5 }
    ]
  }
];

export function createMiniDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of ['S', 'H'] as const) {
    for (let rank = 1; rank <= 5; rank += 1) {
      deck.push({ suit, rank });
    }
  }
  return deck;
}

export function evaluateMiniHand(cards: readonly PlayingCard[]): MiniHandRank {
  if (cards.length !== 3) {
    throw new Error('Mini hand requires exactly 3 cards');
  }
  const suits = new Set(cards.map((c) => c.suit));
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const uniqueRanks = new Set(ranks);

  const isFlush = suits.size === 1;
  const isStraight = uniqueRanks.size === 3 && ranks[2] - ranks[0] === 2;

  if (isFlush && isStraight) return 'mini-straight-flush';
  if (isFlush) return 'mini-flush';
  if (isStraight) return 'mini-straight';
  if (uniqueRanks.size === 2) return 'mini-one-pair';
  return 'mini-high-card';
}

// ============================================================
// 2. 표준 52장 5장 포커 (C(52,5) = 2,598,960)
// ============================================================
export type PokerHandRank =
  | 'royal-flush'
  | 'straight-flush'
  | 'four-of-a-kind'
  | 'full-house'
  | 'flush'
  | 'straight'
  | 'three-of-a-kind'
  | 'two-pair'
  | 'one-pair'
  | 'high-card';

export interface PokerHandSpec {
  id: PokerHandRank;
  label: string;
  exactCount: number;
  oddsText: string;
  sampleCards: PlayingCard[];
}

export const POKER_TOTAL_HANDS = 2598960; // C(52, 5)

export const POKER_HAND_SPECS: readonly PokerHandSpec[] = [
  {
    id: 'royal-flush',
    label: '로열 스트레이트 플러시',
    exactCount: 4,
    oddsText: '약 649,740판에 1번',
    sampleCards: [
      { suit: 'S', rank: 10 },
      { suit: 'S', rank: 11 },
      { suit: 'S', rank: 12 },
      { suit: 'S', rank: 13 },
      { suit: 'S', rank: 1 }
    ]
  },
  {
    id: 'straight-flush',
    label: '스트레이트 플러시',
    exactCount: 36,
    oddsText: '약 72,193판에 1번',
    sampleCards: [
      { suit: 'H', rank: 5 },
      { suit: 'H', rank: 6 },
      { suit: 'H', rank: 7 },
      { suit: 'H', rank: 8 },
      { suit: 'H', rank: 9 }
    ]
  },
  {
    id: 'four-of-a-kind',
    label: '포카드',
    exactCount: 624,
    oddsText: '약 4,165판에 1번',
    sampleCards: [
      { suit: 'S', rank: 7 },
      { suit: 'H', rank: 7 },
      { suit: 'D', rank: 7 },
      { suit: 'C', rank: 7 },
      { suit: 'S', rank: 13 }
    ]
  },
  {
    id: 'full-house',
    label: '풀하우스',
    exactCount: 3744,
    oddsText: '약 694판에 1번',
    sampleCards: [
      { suit: 'S', rank: 9 },
      { suit: 'H', rank: 9 },
      { suit: 'D', rank: 9 },
      { suit: 'C', rank: 4 },
      { suit: 'S', rank: 4 }
    ]
  },
  {
    id: 'flush',
    label: '플러시',
    exactCount: 5108,
    oddsText: '약 509판에 1번',
    sampleCards: [
      { suit: 'D', rank: 2 },
      { suit: 'D', rank: 5 },
      { suit: 'D', rank: 8 },
      { suit: 'D', rank: 11 },
      { suit: 'D', rank: 1 }
    ]
  },
  {
    id: 'straight',
    label: '스트레이트',
    exactCount: 10200,
    oddsText: '약 255판에 1번',
    sampleCards: [
      { suit: 'S', rank: 4 },
      { suit: 'H', rank: 5 },
      { suit: 'D', rank: 6 },
      { suit: 'C', rank: 7 },
      { suit: 'S', rank: 8 }
    ]
  },
  {
    id: 'three-of-a-kind',
    label: '트리플',
    exactCount: 54912,
    oddsText: '약 47판에 1번',
    sampleCards: [
      { suit: 'S', rank: 12 },
      { suit: 'H', rank: 12 },
      { suit: 'D', rank: 12 },
      { suit: 'C', rank: 3 },
      { suit: 'S', rank: 8 }
    ]
  },
  {
    id: 'two-pair',
    label: '투페어',
    exactCount: 123552,
    oddsText: '약 21판에 1번',
    sampleCards: [
      { suit: 'S', rank: 11 },
      { suit: 'H', rank: 11 },
      { suit: 'D', rank: 5 },
      { suit: 'C', rank: 5 },
      { suit: 'S', rank: 2 }
    ]
  },
  {
    id: 'one-pair',
    label: '원페어',
    exactCount: 1098240,
    oddsText: '약 2.4판에 1번',
    sampleCards: [
      { suit: 'S', rank: 1 },
      { suit: 'H', rank: 1 },
      { suit: 'D', rank: 9 },
      { suit: 'C', rank: 6 },
      { suit: 'S', rank: 3 }
    ]
  },
  {
    id: 'high-card',
    label: '하이카드',
    exactCount: 1302540,
    oddsText: '약 2판에 1번',
    sampleCards: [
      { suit: 'S', rank: 13 },
      { suit: 'H', rank: 10 },
      { suit: 'D', rank: 7 },
      { suit: 'C', rank: 4 },
      { suit: 'S', rank: 2 }
    ]
  }
];

export function createStandardDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of ['S', 'H', 'D', 'C'] as const) {
    for (let rank = 1; rank <= 13; rank += 1) {
      deck.push({ suit, rank });
    }
  }
  return deck;
}

export function drawRandomCards(
  deck: readonly PlayingCard[],
  count: number,
  rng: () => number = Math.random
): PlayingCard[] {
  const copy = deck.slice();
  for (let i = 0; i < count; i += 1) {
    const j = i + Math.floor(rng() * (copy.length - i));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, count);
}

export function evaluateFiveCardHand(cards: readonly PlayingCard[]): PokerHandRank {
  if (cards.length !== 5) {
    throw new Error('Poker hand requires exactly 5 cards');
  }
  const suits = new Set(cards.map((c) => c.suit));
  const isFlush = suits.size === 1;

  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const rankCounts = new Map<number, number>();
  for (const r of ranks) {
    rankCounts.set(r, (rankCounts.get(r) ?? 0) + 1);
  }
  const counts = Array.from(rankCounts.values()).sort((a, b) => b - a);
  const isAllDistinct = counts.length === 5;

  const isRoyalSeq =
    isAllDistinct &&
    ranks[0] === 1 &&
    ranks[1] === 10 &&
    ranks[2] === 11 &&
    ranks[3] === 12 &&
    ranks[4] === 13;

  const isRegularStraight = isAllDistinct && ranks[4] - ranks[0] === 4;
  const isStraight = isRoyalSeq || isRegularStraight;

  if (isFlush && isRoyalSeq) return 'royal-flush';
  if (isFlush && isStraight) return 'straight-flush';
  if (counts[0] === 4) return 'four-of-a-kind';
  if (counts[0] === 3 && counts[1] === 2) return 'full-house';
  if (isFlush) return 'flush';
  if (isStraight) return 'straight';
  if (counts[0] === 3) return 'three-of-a-kind';
  if (counts[0] === 2 && counts[1] === 2) return 'two-pair';
  if (counts[0] === 2) return 'one-pair';
  return 'high-card';
}

// ============================================================
// 3. 52장 족보 경우의 수 조립 퍼즐
// ============================================================
export interface BuilderStep {
  id: string;
  label: string;
  hint: string;
  options: { value: number; caption: string }[];
  correctValue: number;
}

export interface CombinatoricsPuzzle {
  id: string;
  title: string;
  handId: PokerHandRank;
  summary: string;
  sampleCards: PlayingCard[];
  steps: BuilderStep[];
  subtractCount?: number;
  subtractReason?: string;
  exactTotal: number;
  hints: [string, string, string];
}

export const COMBINATORICS_PUZZLES: readonly CombinatoricsPuzzle[] = [
  {
    id: 'cp-royal',
    title: '로열 스트레이트 플러시',
    handId: 'royal-flush',
    summary: '같은 무늬의 10·J·Q·K·A 다섯 장이 모이는 경우의 수를 조립해 보세요.',
    sampleCards: POKER_HAND_SPECS[0].sampleCards,
    steps: [
      {
        id: 'suit',
        label: '1단계 · 무늬 고르기 (♠ ♥ ♦ ♣)',
        hint: '트럼프 카드에는 무늬가 몇 종류 있을까요?',
        options: [
          { value: 2, caption: '2가지' },
          { value: 4, caption: '4가지' },
          { value: 13, caption: '13가지' }
        ],
        correctValue: 4
      },
      {
        id: 'seq',
        label: '2단계 · 10-J-Q-K-A 조합 수',
        hint: '한 무늬 안에서 10·J·Q·K·A는 딱 몇 묶음일까요?',
        options: [
          { value: 1, caption: '1가지' },
          { value: 5, caption: '5가지' },
          { value: 10, caption: '10가지' }
        ],
        correctValue: 1
      }
    ],
    exactTotal: 4,
    hints: [
      '무늬(♠, ♥, ♦, ♣)만 고르면 10·J·Q·K·A 다섯 장은 자동으로 정해져요.',
      '각 무늬마다 로열 스트레이트 플러시는 딱 1가지씩만 존재해요.',
      '따라서 4 × 1 = 4가지! 2,598,960판 중 단 4가지라 약 65만 판에 1번 나와요.'
    ]
  },
  {
    id: 'cp-sf',
    title: '스트레이트 플러시 (로열 포함)',
    handId: 'straight-flush',
    summary: '같은 무늬로 숫자 5장이 연속(A-2-3-4-5 ~ 10-J-Q-K-A)되는 경우를 구해 보세요.',
    sampleCards: POKER_HAND_SPECS[1].sampleCards,
    steps: [
      {
        id: 'suit',
        label: '1단계 · 무늬 고르기',
        hint: '4개 무늬 중 하나를 골라요.',
        options: [
          { value: 4, caption: '4가지' },
          { value: 8, caption: '8가지' },
          { value: 13, caption: '13가지' }
        ],
        correctValue: 4
      },
      {
        id: 'start',
        label: '2단계 · 연속 5장의 시작 숫자 고르기',
        hint: 'A(1)부터 시작해서 10(10-J-Q-K-A)까지 시작할 수 있는 숫자는 몇 개일까요?',
        options: [
          { value: 9, caption: '9가지' },
          { value: 10, caption: '10가지' },
          { value: 13, caption: '13가지' }
        ],
        correctValue: 10
      }
    ],
    exactTotal: 40,
    hints: [
      '먼저 4가지 무늬 중 하나를 고른 뒤, 연속된 5장이 어디서 시작하는지 세어 보세요.',
      'A-2-3-4-5, 2-3-4-5-6, …, 10-J-Q-K-A까지 시작점은 총 10개예요.',
      '4 × 10 = 40가지(로열 4가지 제외하면 36가지)예요!'
    ]
  },
  {
    id: 'cp-four',
    title: '포카드 (Four of a Kind)',
    handId: 'four-of-a-kind',
    summary: '같은 숫자 4장 + 나머지 카드 1장으로 이루어진 포카드 경우의 수를 구해 보세요.',
    sampleCards: POKER_HAND_SPECS[2].sampleCards,
    steps: [
      {
        id: 'quad-rank',
        label: '1단계 · 4장이 될 숫자 고르기 (A~K)',
        hint: 'A부터 K까지 숫자는 모두 몇 종류일까요?',
        options: [
          { value: 4, caption: '4가지' },
          { value: 12, caption: '12가지' },
          { value: 13, caption: '13가지' }
        ],
        correctValue: 13
      },
      {
        id: 'kicker',
        label: '2단계 · 남은 카드 중 1장 고르기',
        hint: '52장에서 이미 뽑은 4장을 빼면 몇 장이 남을까요?',
        options: [
          { value: 12, caption: '12장' },
          { value: 48, caption: '48장' },
          { value: 51, caption: '51장' }
        ],
        correctValue: 48
      }
    ],
    exactTotal: 624,
    hints: [
      '같은 숫자 4장은 무늬 4개를 전부 써야 하므로 숫자만 고르면 4장이 한 번에 결정돼요.',
      '남은 1장은 52장 중 이미 쓴 4장을 뺀 48장 중에서 아무거나 고를 수 있어요.',
      '13 × 48 = 624가지! 약 4,165판에 1번 나오는 아주 귀한 족보예요.'
    ]
  },
  {
    id: 'cp-fullhouse',
    title: '풀하우스 (3장 + 2장)',
    handId: 'full-house',
    summary: '같은 숫자 3장(트리플)과 다른 숫자 2장(원페어)을 조합해 보세요.',
    sampleCards: POKER_HAND_SPECS[3].sampleCards,
    steps: [
      {
        id: 'trip-rank',
        label: '1단계 · 3장짜리 숫자(13) × 무늬 3개 고르기(4)',
        hint: '13가지 숫자 × 4개 무늬 중 3개 고르기(4) = 52가지예요.',
        options: [
          { value: 39, caption: '39가지 (13×3)' },
          { value: 52, caption: '52가지 (13×4)' },
          { value: 65, caption: '65가지 (13×5)' }
        ],
        correctValue: 52
      },
      {
        id: 'pair-rank',
        label: '2단계 · 남은 숫자 중 2장짜리 숫자 고르기',
        hint: '3장으로 쓴 숫자 1개를 빼면 몇 개의 숫자가 남을까요?',
        options: [
          { value: 11, caption: '11가지' },
          { value: 12, caption: '12가지' },
          { value: 13, caption: '13가지' }
        ],
        correctValue: 12
      },
      {
        id: 'pair-suit',
        label: '3단계 · 2장짜리 숫자의 무늬 2개 고르기',
        hint: '♠♥, ♠♦, ♠♣, ♥♦, ♥♣, ♦♣ — 4개 무늬 중 2개를 고르는 방법은 몇 가지일까요?',
        options: [
          { value: 4, caption: '4가지' },
          { value: 6, caption: '6가지' },
          { value: 12, caption: '12가지' }
        ],
        correctValue: 6
      }
    ],
    exactTotal: 3744,
    hints: [
      '먼저 3장짜리 숫자(13)와 무늬(4가지)를 곱하면 52가지가 돼요.',
      '그다음 남은 12개 숫자 중 하나를 고르고, 4개 무늬 중 2개를 고르는 경우(6가지)를 곱해요.',
      '52 × 12 × 6 = 3,744가지! 약 694판에 1번 나와요.'
    ]
  },
  {
    id: 'cp-twopair',
    title: '투페어 (Two Pair)',
    handId: 'two-pair',
    summary: '서로 다른 숫자 2쌍 + 나머지 1장! 아이들이 가장 많이 궁금해하는 투페어 계산이에요.',
    sampleCards: POKER_HAND_SPECS[7].sampleCards,
    steps: [
      {
        id: 'pair-ranks',
        label: '1단계 · 페어가 될 숫자 2개 고르기 (순서 무관)',
        hint: '13개 중 2개를 순서 없이 고르면 (13×12)÷2 = 78가지예요!',
        options: [
          { value: 26, caption: '26가지' },
          { value: 78, caption: '78가지' },
          { value: 156, caption: '156가지' }
        ],
        correctValue: 78
      },
      {
        id: 'pair-suits',
        label: '2단계 · 두 페어의 무늬 짝 고르기 (6 × 6)',
        hint: '각 페어마다 무늬 2개 고르는 방법이 6가지씩 있어요. 6 × 6은?',
        options: [
          { value: 12, caption: '12가지 (6+6)' },
          { value: 36, caption: '36가지 (6×6)' },
          { value: 48, caption: '48가지' }
        ],
        correctValue: 36
      },
      {
        id: 'kicker',
        label: '3단계 · 남은 1장 고르기 (앞의 2개 숫자 제외)',
        hint: '남은 11개 숫자 × 4개 무늬 = 몇 장일까요?',
        options: [
          { value: 44, caption: '44장 (11×4)' },
          { value: 48, caption: '48장 (12×4)' },
          { value: 50, caption: '50장' }
        ],
        correctValue: 44
      }
    ],
    exactTotal: 123552,
    hints: [
      '투페어에서 가장 중요한 함정: (7페어, K페어)와 (K페어, 7페어)는 같으므로 13×12를 2로 나눠 78가지예요.',
      '두 페어 각각의 무늬 조합은 6×6 = 36가지이고, 마지막 1장은 앞의 두 숫자를 뺀 44장 중에서 골라요.',
      '78 × 36 × 44 = 123,552가지! 약 4.75%(21판에 1번) 확률이에요.'
    ]
  }
];

export function evaluateBuilderSelection(
  puzzle: CombinatoricsPuzzle,
  selections: Record<string, number | undefined>
): {
  allSelected: boolean;
  isCorrect: boolean;
  currentProduct: number | null;
} {
  const values: number[] = [];
  for (const step of puzzle.steps) {
    const val = selections[step.id];
    if (val === undefined) {
      return { allSelected: false, isCorrect: false, currentProduct: null };
    }
    values.push(val);
  }
  const product = values.reduce((acc, v) => acc * v, 1) - (puzzle.subtractCount ?? 0);
  const allMatch = puzzle.steps.every((step) => selections[step.id] === step.correctValue);
  return {
    allSelected: true,
    isCorrect: allMatch && product === puzzle.exactTotal,
    currentProduct: product
  };
}
