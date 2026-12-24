import { useMemo, useState } from 'react';
import type { ActivityProps } from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { soundFeedback } from '../../core/sound';
import { useActiveDuration } from '../../core/useActiveDuration';
import { HintPanel } from '../../components/HintPanel';
import { TopBar } from '../../components/TopBar';
import {
  COMBINATORICS_PUZZLES,
  MINI_HAND_SPECS,
  MINI_TOTAL_HANDS,
  POKER_HAND_SPECS,
  POKER_TOTAL_HANDS,
  SUIT_SYMBOLS,
  createMiniDeck,
  createStandardDeck,
  drawRandomCards,
  evaluateBuilderSelection,
  evaluateFiveCardHand,
  evaluateMiniHand,
  formatRank,
  isRedSuit,
  type MiniHandRank,
  type PlayingCard,
  type PokerHandRank
} from './logic';

type LabTab = 'mini' | 'builder' | 'simulator';

const MINI_HINTS: [string, string, string] = [
  '10장(♠1~5, ♥1~5)에서 3장을 뽑는 전체 경우의 수는 (10×9×8)÷(3×2×1) = 120가지예요.',
  '50판, 500판 뽑기를 여러 번 눌러 보세요. 뽑는 횟수가 많아질수록 실험 비율이 수학 확률에 가까워져요!',
  '미니 스트레이트 플러시는 120가지 중 6가지(5.0%), 미니 원페어는 40가지(33.3%)예요. 같은 곱셈 원리가 52장 포커에도 그대로 적용돼요!'
];

const SIM_HINTS: [string, string, string] = [
  '52장에서 5장을 순서 없이 뽑는 전체 경우의 수는 2,598,960가지예요.',
  '1,000판을 뽑아도 스트레이트 플러시(약 6만~7만 판에 1번)는 좀처럼 안 나와요. 반대로 원페어(42.3%)와 하이카드(50.1%)가 대부분을 차지해요.',
  '여러 번 1,000판 뽑기를 누적해 보면 투페어(약 4.75%)와 트리플(약 2.11%)이 수학 확률에 가까워지는 "큰 수의 법칙"을 볼 수 있어요!'
];

function CardChip({ card }: { card: PlayingCard }) {
  const red = isRedSuit(card.suit);
  return (
    <div className={`cp-card ${red ? 'is-red' : 'is-black'}`} aria-label={`${SUIT_SYMBOLS[card.suit]} ${formatRank(card.rank)}`}>
      <span className="cp-card-corner">{formatRank(card.rank)}</span>
      <span className="cp-card-suit">{SUIT_SYMBOLS[card.suit]}</span>
    </div>
  );
}

export default function CardProbabilityActivity({ store, childLabel, onExit }: ActivityProps) {
  const [tab, setTab] = useState<LabTab>('mini');
  const [revealedHint, setRevealedHint] = useState(0);

  // 1. 미니 덱 상태
  const miniDeck = useMemo(() => createMiniDeck(), []);
  const [miniDrawn, setMiniDrawn] = useState<PlayingCard[]>(MINI_HAND_SPECS[0].sampleCards);
  const [miniLastRank, setMiniLastRank] = useState<MiniHandRank>('mini-straight-flush');
  const [miniCounts, setMiniCounts] = useState<Record<MiniHandRank, number>>({
    'mini-straight-flush': 0,
    'mini-flush': 0,
    'mini-straight': 0,
    'mini-one-pair': 0,
    'mini-high-card': 0
  });
  const [miniRuns, setMiniRuns] = useState(0);

  // 2. 52장 경우의 수 조립기 상태
  const [puzzleId, setPuzzleId] = useState<string>(COMBINATORICS_PUZZLES[1].id);
  const activePuzzle = useMemo(
    () => COMBINATORICS_PUZZLES.find((p) => p.id === puzzleId) ?? COMBINATORICS_PUZZLES[0],
    [puzzleId]
  );
  const [selections, setSelections] = useState<Record<string, number | undefined>>({});
  const [builderFeedback, setBuilderFeedback] = useState<string | null>(null);
  const [builderAttempts, setBuilderAttempts] = useState(1);

  // 3. 52장 고속 시뮬레이터 상태
  const standardDeck = useMemo(() => createStandardDeck(), []);
  const [simDrawn, setSimDrawn] = useState<PlayingCard[]>(POKER_HAND_SPECS[7].sampleCards);
  const [simLastRank, setSimLastRank] = useState<PokerHandRank>('two-pair');
  const [simCounts, setSimCounts] = useState<Record<PokerHandRank, number>>({
    'royal-flush': 0,
    'straight-flush': 0,
    'four-of-a-kind': 0,
    'full-house': 0,
    flush: 0,
    straight: 0,
    'three-of-a-kind': 0,
    'two-pair': 0,
    'one-pair': 0,
    'high-card': 0
  });
  const [simRuns, setSimRuns] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  const runMiniSimulation = (times: number) => {
    soundFeedback.playPlace();
    const nextCounts = { ...miniCounts };
    let lastHand = miniDrawn;
    let lastRank = miniLastRank;
    for (let i = 0; i < times; i += 1) {
      const hand = drawRandomCards(miniDeck, 3);
      const rank = evaluateMiniHand(hand);
      nextCounts[rank] += 1;
      lastHand = hand;
      lastRank = rank;
    }
    setMiniDrawn(lastHand);
    setMiniLastRank(lastRank);
    setMiniCounts(nextCounts);
    setMiniRuns((prev) => prev + times);
    setSavedNotice(null);
  };

  const runPokerSimulation = (times: number) => {
    soundFeedback.playPlace();
    const nextCounts = { ...simCounts };
    let lastHand = simDrawn;
    let lastRank = simLastRank;
    for (let i = 0; i < times; i += 1) {
      const hand = drawRandomCards(standardDeck, 5);
      const rank = evaluateFiveCardHand(hand);
      nextCounts[rank] += 1;
      lastHand = hand;
      lastRank = rank;
    }
    setSimDrawn(lastHand);
    setSimLastRank(lastRank);
    setSimCounts(nextCounts);
    setSimRuns((prev) => prev + times);
    setSavedNotice(null);
  };

  const builderEval = useMemo(
    () => evaluateBuilderSelection(activePuzzle, selections),
    [activePuzzle, selections]
  );

  const handleCheckBuilder = async () => {
    if (!builderEval.allSelected) return;
    if (builderEval.isCorrect) {
      soundFeedback.playSuccess();
      const pct = ((activePuzzle.exactTotal / POKER_TOTAL_HANDS) * 100).toFixed(4);
      const everyN = Math.round(POKER_TOTAL_HANDS / activePuzzle.exactTotal).toLocaleString();
      setBuilderFeedback(
        `정확해요! ${activePuzzle.exactTotal.toLocaleString()}가지 (약 ${pct}%, 약 ${everyN}판에 1번)`
      );
      await store.saveResult({
        id: createResultId('cp'),
        child_label: childLabel,
        module_id: 'card-probability',
        subject: 'math',
        interaction_type: 'simulation',
        item_id: activePuzzle.id,
        outcome_type: 'solved',
        is_solved: true,
        attempts: builderAttempts,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: {
          mode: 'builder',
          hand_id: activePuzzle.handId,
          exact_total: activePuzzle.exactTotal
        },
        finished_at: new Date().toISOString()
      });
    } else {
      soundFeedback.playGentleNotice();
      setBuilderAttempts((prev) => prev + 1);
      setBuilderFeedback(
        `현재 계산은 ${builderEval.currentProduct?.toLocaleString()}가지예요. 단계별 설명이나 힌트를 보며 다시 골라 보세요!`
      );
    }
  };

  const handleSaveExploration = async (mode: 'mini' | 'simulator') => {
    const runs = mode === 'mini' ? miniRuns : simRuns;
    if (runs === 0) return;
    await store.saveResult({
      id: createResultId('cp'),
      child_label: childLabel,
      module_id: 'card-probability',
      subject: 'math',
      interaction_type: 'simulation',
      item_id: `cp-${mode}`,
      outcome_type: 'explored',
      attempts: 1,
      duration_sec: getDurationSec(),
      max_hint_level: revealedHint,
      detail_json: {
        mode,
        total_runs: runs,
        counts: mode === 'mini' ? miniCounts : simCounts
      },
      finished_at: new Date().toISOString()
    });
    soundFeedback.playSuccess();
    setSavedNotice(`${runs.toLocaleString()}판 실험 기록을 저장했어요!`);
  };

  const currentHints: [string, string, string] =
    tab === 'mini' ? MINI_HINTS : tab === 'builder' ? activePuzzle.hints : SIM_HINTS;

  return (
    <div className="app-shell">
      <TopBar
        title="카드 확률 실험실"
        subtitle="미니 덱부터 52장 포커까지 경우의 수와 확률 탐구"
        showBack
        onBack={onExit}
      />

      <div className="activity-workspace">
        <main className="board-pane">
          {/* 3가지 모드 탭 */}
          <div className="problem-selector-row" role="tablist" aria-label="실험 모드 선택">
            {(
              [
                ['mini', '1. 입문 · 미니 덱 (10장)'],
                ['builder', '2. 52장 족보 경우의 수 조립'],
                ['simulator', '3. 52장 고속 뽑기 시뮬레이터']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`problem-tab touch-target ${tab === key ? 'is-active' : ''}`}
                onClick={() => {
                  soundFeedback.playTap();
                  setTab(key);
                  setRevealedHint(0);
                  setSavedNotice(null);
                  resetDuration();
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'mini' && (
            <>
              <div className="rule-banner">
                <div className="rule-badges">
                  <span className="pill pill-blue">입문 · ♠1~5, ♥1~5 (10장 중 3장 뽑기)</span>
                  <span className="pill pill-teal">전체 120가지</span>
                  <span className="pill pill-amber">누적 실험 {miniRuns.toLocaleString()}판</span>
                </div>
              </div>

              <div className="board-card">
                <div className="cp-stage">
                  <div className="cp-draw-box">
                    <div className="cp-card-row">
                      {miniDrawn.map((card, i) => (
                        <CardChip key={`${card.suit}-${card.rank}-${i}`} card={card} />
                      ))}
                    </div>
                    <div className="cp-last-badge">
                      방금 뽑은 패:{' '}
                      <strong>
                        {MINI_HAND_SPECS.find((s) => s.id === miniLastRank)?.label}
                      </strong>
                    </div>
                  </div>

                  <div className="cp-table">
                    {MINI_HAND_SPECS.map((spec) => {
                      const theoryPct = (spec.exactCount / MINI_TOTAL_HANDS) * 100;
                      const expPct = miniRuns > 0 ? (miniCounts[spec.id] / miniRuns) * 100 : 0;
                      return (
                        <div key={spec.id} className="cp-row">
                          <div className="cp-row-top">
                            <strong>{spec.label}</strong>
                            <span className="cp-row-nums">
                              실험 {expPct.toFixed(1)}% ({miniCounts[spec.id]}회) · 수학{' '}
                              {theoryPct.toFixed(1)}% ({spec.exactCount}/120)
                            </span>
                          </div>
                          <div className="cp-bars">
                            <div className="cp-bar-track">
                              <div
                                className="cp-bar-fill is-exp"
                                style={{ width: `${Math.min(100, expPct * 2)}%` }}
                              />
                            </div>
                            <div className="cp-bar-track">
                              <div
                                className="cp-bar-fill is-theory"
                                style={{ width: `${Math.min(100, theoryPct * 2)}%` }}
                              />
                            </div>
                          </div>
                          <div className="cp-formula-note">{spec.formulaText}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'builder' && (
            <>
              <div className="theme-filter-row" role="tablist" aria-label="조립할 족보 선택">
                {COMBINATORICS_PUZZLES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={activePuzzle.id === p.id}
                    className={`theme-filter-pill touch-target ${
                      activePuzzle.id === p.id ? 'is-active' : ''
                    }`}
                    onClick={() => {
                      soundFeedback.playTap();
                      setPuzzleId(p.id);
                      setSelections({});
                      setBuilderFeedback(null);
                      setBuilderAttempts(1);
                      setRevealedHint(0);
                      resetDuration();
                    }}
                  >
                    {p.title}
                  </button>
                ))}
              </div>

              <div className="board-card">
                <div className="cp-stage">
                  <div className="cp-draw-box">
                    <div className="cp-card-row">
                      {activePuzzle.sampleCards.map((card, i) => (
                        <CardChip key={`${card.suit}-${card.rank}-${i}`} card={card} />
                      ))}
                    </div>
                    <p className="side-desc" style={{ textAlign: 'center' }}>
                      {activePuzzle.summary}
                    </p>
                  </div>

                  <div className="cp-builder-steps">
                    {activePuzzle.steps.map((step) => (
                      <div key={step.id} className="cp-step-card">
                        <div className="cp-step-title">{step.label}</div>
                        <div className="cp-step-hint">{step.hint}</div>
                        <div className="choice-grid">
                          {step.options.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`choice-chip touch-target ${
                                selections[step.id] === opt.value ? 'is-selected' : ''
                              }`}
                              onClick={() => {
                                soundFeedback.playTap();
                                setSelections((prev) => ({ ...prev, [step.id]: opt.value }));
                                setBuilderFeedback(null);
                              }}
                            >
                              {opt.caption}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'simulator' && (
            <>
              <div className="rule-banner">
                <div className="rule-badges">
                  <span className="pill pill-blue">52장 표준 덱 (5장 뽑기)</span>
                  <span className="pill pill-teal">전체 2,598,960가지</span>
                  <span className="pill pill-amber">누적 실험 {simRuns.toLocaleString()}판</span>
                </div>
              </div>

              <div className="board-card">
                <div className="cp-stage">
                  <div className="cp-draw-box">
                    <div className="cp-card-row">
                      {simDrawn.map((card, i) => (
                        <CardChip key={`${card.suit}-${card.rank}-${i}`} card={card} />
                      ))}
                    </div>
                    <div className="cp-last-badge">
                      방금 뽑은 패:{' '}
                      <strong>
                        {POKER_HAND_SPECS.find((s) => s.id === simLastRank)?.label}
                      </strong>
                    </div>
                  </div>

                  <div className="cp-table">
                    {POKER_HAND_SPECS.map((spec) => {
                      const theoryPct = (spec.exactCount / POKER_TOTAL_HANDS) * 100;
                      const expPct = simRuns > 0 ? (simCounts[spec.id] / simRuns) * 100 : 0;
                      return (
                        <div key={spec.id} className="cp-row is-compact">
                          <div className="cp-row-top">
                            <strong>{spec.label}</strong>
                            <span className="cp-row-nums">
                              실험 {expPct.toFixed(2)}% ({simCounts[spec.id].toLocaleString()}회) ·
                              수학 {theoryPct < 0.01 ? theoryPct.toFixed(4) : theoryPct.toFixed(2)}%
                              ({spec.oddsText})
                            </span>
                          </div>
                          <div className="cp-bars">
                            <div className="cp-bar-track">
                              <div
                                className="cp-bar-fill is-exp"
                                style={{ width: `${Math.min(100, expPct * 1.8)}%` }}
                              />
                            </div>
                            <div className="cp-bar-track">
                              <div
                                className="cp-bar-fill is-theory"
                                style={{ width: `${Math.min(100, theoryPct * 1.8)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>

        <aside className="side-pane">
          {tab === 'mini' && (
            <section className="side-card">
              <h3>미니 덱 뽑기 실험</h3>
              <p className="side-desc">
                파란 막대는 <strong>내가 뽑은 실험 비율</strong>, 초록 막대는{' '}
                <strong>수학으로 계산한 확률</strong>이에요.
              </p>
              <div className="cp-btn-col">
                <button
                  type="button"
                  className="btn-primary touch-target"
                  onClick={() => runMiniSimulation(1)}
                >
                  1판 뽑기
                </button>
                <button
                  type="button"
                  className="btn-teal touch-target"
                  onClick={() => runMiniSimulation(50)}
                >
                  50판 뽑기
                </button>
                <button
                  type="button"
                  className="btn-teal touch-target"
                  onClick={() => runMiniSimulation(500)}
                >
                  500판 뽑기
                </button>
                <div className="kt-action-row">
                  <button
                    type="button"
                    className="btn-secondary touch-target"
                    disabled={miniRuns === 0}
                    onClick={() => void handleSaveExploration('mini')}
                  >
                    기록 남기기
                  </button>
                  <button
                    type="button"
                    className="btn-outline touch-target"
                    onClick={() => {
                      soundFeedback.playTap();
                      setMiniRuns(0);
                      setMiniCounts({
                        'mini-straight-flush': 0,
                        'mini-flush': 0,
                        'mini-straight': 0,
                        'mini-one-pair': 0,
                        'mini-high-card': 0
                      });
                      setSavedNotice(null);
                    }}
                  >
                    초기화
                  </button>
                </div>
              </div>
              {savedNotice && <div className="mirror-feedback">{savedNotice}</div>}
            </section>
          )}

          {tab === 'builder' && (
            <section className="side-card">
              <h3>경우의 수 식 확인</h3>
              <p className="side-desc">
                각 단계에서 알맞은 개수를 고르면 곱셈으로 전체 경우의 수가 계산돼요.
              </p>
              <div className="cp-calc-box">
                {activePuzzle.steps.map((s, idx) => (
                  <span key={s.id}>
                    {idx > 0 ? ' × ' : ''}
                    <strong>{selections[s.id] ?? '?'}</strong>
                  </span>
                ))}
                <span>
                  {' = '}
                  <strong>
                    {builderEval.currentProduct !== null
                      ? `${builderEval.currentProduct.toLocaleString()}가지`
                      : '?'}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                className="btn-primary touch-target"
                disabled={!builderEval.allSelected}
                onClick={() => void handleCheckBuilder()}
              >
                계산 확인하기
              </button>
              {builderFeedback && (
                <div
                  className={
                    builderEval.isCorrect ? 'mirror-feedback' : 'pill pill-amber'
                  }
                >
                  {builderFeedback}
                </div>
              )}
            </section>
          )}

          {tab === 'simulator' && (
            <section className="side-card">
              <h3>52장 고속 뽑기</h3>
              <p className="side-desc">
                실제 52장 카드에서 중복 없이 5장을 뽑아 족보를 세어 봐요. 파랑(실험)과
                초록(수학)이 가까워지나요?
              </p>
              <div className="cp-btn-col">
                <button
                  type="button"
                  className="btn-primary touch-target"
                  onClick={() => runPokerSimulation(1)}
                >
                  1판 뽑기
                </button>
                <button
                  type="button"
                  className="btn-teal touch-target"
                  onClick={() => runPokerSimulation(100)}
                >
                  100판 뽑기
                </button>
                <button
                  type="button"
                  className="btn-teal touch-target"
                  onClick={() => runPokerSimulation(1000)}
                >
                  1,000판 뽑기
                </button>
                <div className="kt-action-row">
                  <button
                    type="button"
                    className="btn-secondary touch-target"
                    disabled={simRuns === 0}
                    onClick={() => void handleSaveExploration('simulator')}
                  >
                    기록 남기기
                  </button>
                  <button
                    type="button"
                    className="btn-outline touch-target"
                    onClick={() => {
                      soundFeedback.playTap();
                      setSimRuns(0);
                      setSimCounts({
                        'royal-flush': 0,
                        'straight-flush': 0,
                        'four-of-a-kind': 0,
                        'full-house': 0,
                        flush: 0,
                        straight: 0,
                        'three-of-a-kind': 0,
                        'two-pair': 0,
                        'one-pair': 0,
                        'high-card': 0
                      });
                      setSavedNotice(null);
                    }}
                  >
                    초기화
                  </button>
                </div>
              </div>
              {savedNotice && <div className="mirror-feedback">{savedNotice}</div>}
            </section>
          )}

          <HintPanel
            hints={currentHints}
            revealedLevel={revealedHint}
            onRevealNext={() => setRevealedHint((prev) => Math.min(3, prev + 1))}
          />
        </aside>
      </div>
    </div>
  );
}
