import type { OutcomeType } from '../../core/activity';

export interface DilemmaCard {
  id: string;
  text: string;
  suggestedSide: 'A' | 'B';
}

export interface DilemmaConfig {
  situation: string;
  optionA: string;
  optionB: string;
  cards: DilemmaCard[];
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
 * 정답이 없는 철학·딜레마 활동의 결과 메타데이터를 구성한다.
 * - 생각 메모를 작성하면 outcome_type: 'reflected'
 * - 메모 없이 탐색·분류만 마쳤으면 outcome_type: 'explored'
 * - is_solved는 항상 undefined
 */
export function buildDilemmaOutcome(
  choice: DilemmaChoice,
  reflectionText: string,
  placements: Record<string, CardZone>
): {
  outcome_type: OutcomeType;
  is_solved: undefined;
  reflection_text: string | undefined;
  detail_json: Record<string, unknown>;
} {
  const trimmed = reflectionText.trim();
  const balance = calculateThoughtBalance(placements);
  return {
    outcome_type: trimmed.length > 0 ? 'reflected' : 'explored',
    is_solved: undefined,
    reflection_text: trimmed.length > 0 ? trimmed : undefined,
    detail_json: {
      choice,
      cards_a: balance.countA,
      cards_b: balance.countB,
      lean: balance.lean
    }
  };
}
