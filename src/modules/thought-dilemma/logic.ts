import type { OutcomeType } from '../../core/activity';

export type DilemmaTheme = 'daily' | 'justice' | 'merit' | 'market';

export const DILEMMA_THEME_LABELS: Record<DilemmaTheme, string> = {
  daily: '일상 생각',
  justice: '정의란 무엇인가',
  merit: '공정하다는 착각',
  market: '돈으로 살 수 없는 것들'
};

export interface DilemmaCard {
  id: string;
  text: string;
  suggestedSide: 'A' | 'B';
}

export interface DilemmaTwist {
  question: string;
  optionA: string;
  optionB: string;
}

export interface DilemmaConfig {
  theme?: DilemmaTheme;
  bookTitle?: string;
  situation: string;
  optionA: string;
  optionB: string;
  cards: DilemmaCard[];
  twist?: DilemmaTwist;
  reflectionPrompt: string;
}

export type CardZone = 'tray' | 'A' | 'B';
export type DilemmaChoice = 'A' | 'B' | 'undecided';

export function calculateThoughtBalance(placements: Record<string, CardZone>): {
  countA: number;
  countB: number;
  tiltDeg: number;
  lean: 'A' | 'B' | 'balanced';
} {
  let countA = 0;
  let countB = 0;

  for (const zone of Object.values(placements)) {
    if (zone === 'A') countA += 1;
    else if (zone === 'B') countB += 1;
  }

  const diff = countB - countA;
  const tiltDeg = Math.max(-12, Math.min(12, diff * 4));
  const lean = diff < 0 ? 'A' : diff > 0 ? 'B' : 'balanced';

  return { countA, countB, tiltDeg, lean };
}

/**
 * 아이의 선택과 조건 변형(Twist)에 따른 생각 변화를
 * 정답·성향 딱지 없이 중립적인 거울 문장으로 돌려준다.
 */
export function describeThinkingMirror(
  choice: DilemmaChoice,
  twistChoice?: DilemmaChoice
): string {
  if (
    choice !== 'undecided' &&
    twistChoice &&
    twistChoice !== 'undecided' &&
    choice !== twistChoice
  ) {
    return '조건이 살짝 바뀌자 내 판단도 달라졌어요! 바로 그 지점이 내가 중요하게 여기는 기준이에요.';
  }
  if (
    choice !== 'undecided' &&
    twistChoice &&
    twistChoice !== 'undecided' &&
    choice === twistChoice
  ) {
    return '조건이 바뀌어도 처음 세운 기준을 끝까지 지켰어요! 일관된 원칙을 중요하게 보는 편이네요.';
  }
  if (choice === 'undecided') {
    return '양쪽 이유를 모두 살피며 신중하게 고민했어요. 서둘러 결론짓지 않는 것도 훌륭한 철학자의 태도예요.';
  }
  return '양쪽 근거를 비교해 보고 나만의 기준을 골랐어요! 이유를 한 줄로 남겨두면 생각이 더 또렷해져요.';
}

/**
 * 정답이 없는 철학·딜레마 활동의 결과 메타데이터를 구성한다.
 * - 생각 메모를 작성하면 outcome_type: 'reflected'
 * - 메모 없이 탐색·분류만 마쳤으면 outcome_type: 'explored'
 * - is_solved는 항상 undefined
 */
export function buildDilemmaOutcome(
  choice: DilemmaChoice,
  reflectionText: string,
  placements: Record<string, CardZone>,
  twistChoice?: DilemmaChoice
): {
  outcome_type: OutcomeType;
  is_solved: undefined;
  reflection_text: string | undefined;
  detail_json: Record<string, unknown>;
} {
  const trimmed = reflectionText.trim();
  const balance = calculateThoughtBalance(placements);
  const changedMind =
    choice !== 'undecided' &&
    twistChoice !== undefined &&
    twistChoice !== 'undecided' &&
    choice !== twistChoice;

  const detail: Record<string, unknown> = {
    choice,
    cards_a: balance.countA,
    cards_b: balance.countB,
    lean: balance.lean
  };

  if (twistChoice !== undefined) {
    detail.twist_choice = twistChoice;
    detail.changed_mind = changedMind;
  }

  return {
    outcome_type: trimmed.length > 0 ? 'reflected' : 'explored',
    is_solved: undefined,
    reflection_text: trimmed.length > 0 ? trimmed : undefined,
    detail_json: detail
  };
}
