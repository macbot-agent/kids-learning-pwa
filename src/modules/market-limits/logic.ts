import type { OutcomeType } from '../../core/activity';

export type MarketZone = 'tray' | 'ok' | 'conditional' | 'no';

export interface MarketScenarioCard {
  id: string;
  title: string;
  priceTag: string;
  description: string;
  counterQuestions: {
    ok: string;
    conditional: string;
    no: string;
  };
}

export interface MarketPackConfig {
  bookTitle: string;
  intro: string;
  cards: MarketScenarioCard[];
  reflectionPrompt: string;
}

export const MARKET_ZONE_LABELS: Record<Exclude<MarketZone, 'tray'>, string> = {
  ok: '돈으로 사도 괜찮아',
  conditional: '조건이 있어야 괜찮아',
  no: '돈으로 사면 망가져'
};

export function countMarketZones(placements: Record<string, MarketZone>): {
  ok: number;
  conditional: number;
  no: number;
  tray: number;
  placedTotal: number;
} {
  let ok = 0;
  let conditional = 0;
  let no = 0;
  let tray = 0;

  for (const zone of Object.values(placements)) {
    if (zone === 'ok') ok += 1;
    else if (zone === 'conditional') conditional += 1;
    else if (zone === 'no') no += 1;
    else tray += 1;
  }

  return { ok, conditional, no, tray, placedTotal: ok + conditional + no };
}

export function getCounterQuestion(
  card: MarketScenarioCard | undefined,
  zone: MarketZone | undefined
): string | null {
  if (!card || !zone || zone === 'tray') return null;
  return card.counterQuestions[zone];
}

/**
 * 정답이 없는 철학 가치 분류 활동의 결과 메타데이터를 구성한다.
 */
export function buildMarketLimitsOutcome(
  placements: Record<string, MarketZone>,
  reflectionText: string,
  packId: string
): {
  outcome_type: OutcomeType;
  is_solved: undefined;
  reflection_text: string | undefined;
  detail_json: Record<string, unknown>;
} {
  const trimmed = reflectionText.trim();
  const counts = countMarketZones(placements);
  return {
    outcome_type: trimmed.length > 0 ? 'reflected' : 'explored',
    is_solved: undefined,
    reflection_text: trimmed.length > 0 ? trimmed : undefined,
    detail_json: {
      pack_id: packId,
      counts,
      placements
    }
  };
}
