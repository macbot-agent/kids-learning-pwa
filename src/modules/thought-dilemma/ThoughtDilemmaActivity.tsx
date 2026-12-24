import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DIFFICULTY_LABELS,
  type ActivityItem,
  type ActivityProps
} from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { soundFeedback } from '../../core/sound';
import { useActiveDuration } from '../../core/useActiveDuration';
import { HintPanel } from '../../components/HintPanel';
import { TopBar } from '../../components/TopBar';
import defaultItemsRaw from '../../data/thought-dilemma.json';
import {
  buildDilemmaOutcome,
  calculateThoughtBalance,
  type CardZone,
  type DilemmaChoice,
  type DilemmaConfig
} from './logic';

const DEFAULT_ITEMS = defaultItemsRaw as unknown as ActivityItem<DilemmaConfig>[];

function initPlacements(config: DilemmaConfig): Record<string, CardZone> {
  const map: Record<string, CardZone> = {};
  for (const card of config.cards) {
    map[card.id] = 'tray';
  }
  return map;
}

export default function ThoughtDilemmaActivity({ store, childLabel, onExit }: ActivityProps) {
  const [activeItemId, setActiveItemId] = useState<string>(DEFAULT_ITEMS[0].id);

  const activeItem = useMemo(
    () => DEFAULT_ITEMS.find((item) => item.id === activeItemId) ?? DEFAULT_ITEMS[0],
    [activeItemId]
  );
  const config = activeItem.config;

  const [placements, setPlacements] = useState<Record<string, CardZone>>(() =>
    initPlacements(config)
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [choice, setChoice] = useState<DilemmaChoice>('undecided');
  const [reflectionText, setReflectionText] = useState('');
  const [revealedHint, setRevealedHint] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  const resetBoard = useCallback(
    (nextConfig: DilemmaConfig) => {
      setPlacements(initPlacements(nextConfig));
      setSelectedCardId(null);
      setChoice('undecided');
      setReflectionText('');
      setRevealedHint(0);
      setSavedNotice(null);
      resetDuration();
    },
    [resetDuration]
  );

  useEffect(() => {
    resetBoard(activeItem.config);
  }, [activeItem, resetBoard]);

  const balance = useMemo(() => calculateThoughtBalance(placements), [placements]);

  const moveCard = (cardId: string, zone: CardZone) => {
    soundFeedback.playPlace();
    setPlacements((prev) => ({ ...prev, [cardId]: zone }));
    setSelectedCardId(null);
    setSavedNotice(null);
  };

  const handleZoneTap = (zone: CardZone, e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.dilemma-card-chip')) {
      return;
    }
    if (selectedCardId) {
      moveCard(selectedCardId, zone);
    }
  };

  const handleSaveThought = async () => {
    const outcome = buildDilemmaOutcome(choice, reflectionText, placements);
    await store.saveResult({
      id: createResultId('td'),
      child_label: childLabel,
      module_id: 'thought-dilemma',
      subject: 'philosophy',
      interaction_type: 'dilemma',
      item_id: activeItem.id,
      outcome_type: outcome.outcome_type,
      is_solved: outcome.is_solved,
      reflection_text: outcome.reflection_text,
      attempts: 1,
      duration_sec: getDurationSec(),
      max_hint_level: revealedHint,
      detail_json: outcome.detail_json,
      finished_at: new Date().toISOString()
    });
    soundFeedback.playSuccess();
    setSavedNotice('내 생각을 멋지게 기록했어요! 다른 주제도 탐구해 볼까요?');
  };

  const cardsInZone = (zone: CardZone) => config.cards.filter((c) => placements[c.id] === zone);

  return (
    <div className="app-shell">
      <TopBar title="생각 저울 딜레마" subtitle={activeItem.title} showBack onBack={onExit} />

      <div className="activity-workspace">
        <main className="board-pane">
          <div className="problem-selector-row" role="tablist" aria-label="딜레마 주제 선택">
            {DEFAULT_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={activeItem.id === item.id}
                className={`problem-tab touch-target ${activeItem.id === item.id ? 'is-active' : ''}`}
                onClick={() => {
                  soundFeedback.playTap();
                  setActiveItemId(item.id);
                }}
              >
                {item.title}
              </button>
            ))}
          </div>

          <div className="rule-banner">
            <div className="rule-badges">
              <span className="pill pill-blue">{DIFFICULTY_LABELS[activeItem.difficulty]}</span>
              <span className="pill pill-teal">정답이 없는 생각 활동</span>
              <span className="pill pill-amber">근거 카드를 A·B 접시에 올려 비교해 보세요</span>
            </div>
          </div>

          <div className="board-card">
            <div className="dilemma-stage">
              <div className="dilemma-story-box">
                <strong>상황 이야기:</strong> {config.situation}
              </div>

              {/* SVG 생각 저울 */}
              <div className="dilemma-svg-wrap">
                <svg viewBox="0 0 760 140" width="100%" height="125" aria-label="생각 저울">
                  <polygon points="380,82 356,128 404,128" fill="#6D597A" />
                  <g
                    style={{
                      transform: `rotate(${balance.tiltDeg}deg)`,
                      transformOrigin: '380px 80px',
                      transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  >
                    <rect x="110" y="74" width="540" height="12" rx="6" fill="#334155" />
                    <circle cx="380" cy="80" r="9" fill="#E9C46A" />
                    <rect x="115" y="42" width="170" height="28" rx="10" fill="#EAF3F8" stroke="#2A6F97" strokeWidth="2.5" />
                    <text x="200" y="61" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1D5373">
                      A쪽 근거 ({balance.countA}장)
                    </text>
                    <rect x="475" y="42" width="170" height="28" rx="10" fill="#E7F6F3" stroke="#2A9D8F" strokeWidth="2.5" />
                    <text x="560" y="61" textAnchor="middle" fontSize="13" fontWeight="800" fill="#207D72">
                      B쪽 근거 ({balance.countB}장)
                    </text>
                  </g>
                </svg>
              </div>

              {/* A / B 분류 영역 */}
              <div className="pan-drop-zones">
                <div
                  className={`pan-box ${selectedCardId ? 'is-drop-target' : ''}`}
                  onClick={(e) => handleZoneTap('A', e)}
                >
                  <div className="pan-box-header">
                    <span>A: {config.optionA}</span>
                    {selectedCardId && <span>여기를 탭해서 놓기</span>}
                  </div>
                  <div className="dilemma-card-list">
                    {cardsInZone('A').map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="dilemma-card-chip touch-target is-placed-a"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveCard(card.id, 'tray');
                        }}
                      >
                        {card.text}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`pan-box ${selectedCardId ? 'is-drop-target' : ''}`}
                  onClick={(e) => handleZoneTap('B', e)}
                >
                  <div className="pan-box-header">
                    <span>B: {config.optionB}</span>
                    {selectedCardId && <span>여기를 탭해서 놓기</span>}
                  </div>
                  <div className="dilemma-card-list">
                    {cardsInZone('B').map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        className="dilemma-card-chip touch-target is-placed-b"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveCard(card.id, 'tray');
                        }}
                      >
                        {card.text}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 근거 카드 보관함 */}
              <div className="coin-tray" onClick={(e) => handleZoneTap('tray', e)}>
                <div className="coin-tray-header">
                  <span>생각 근거 카드 ({cardsInZone('tray').length}장 남음)</span>
                  <span>
                    {selectedCardId
                      ? 'A쪽 또는 B쪽 상자를 탭해 올려보세요'
                      : '카드를 탭해 고른 뒤 내가 공감하는 쪽에 올려보세요'}
                  </span>
                </div>
                <div className="dilemma-card-list">
                  {cardsInZone('tray').map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className={`dilemma-card-chip touch-target ${
                        selectedCardId === card.id ? 'is-selected' : ''
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        soundFeedback.playTap();
                        setSelectedCardId((prev) => (prev === card.id ? null : card.id));
                      }}
                    >
                      {card.text}
                    </button>
                  ))}
                  {cardsInZone('tray').length === 0 && (
                    <span className="hint-empty">모든 근거 카드를 저울에 올려봤어요!</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>

        <aside className="side-pane">
          <section className="side-card">
            <h3>내 생각 정리하기</h3>
            <p className="side-desc">{config.reflectionPrompt}</p>
            <div className="choice-grid">
              {(
                [
                  ['A', 'A쪽 생각'],
                  ['B', 'B쪽 생각'],
                  ['undecided', '아직 고민 중']
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`choice-chip touch-target ${choice === val ? 'is-selected' : ''}`}
                  onClick={() => {
                    soundFeedback.playTap();
                    setChoice(val);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <textarea
              className="reflection-input"
              placeholder="왜 그렇게 생각했나요? 짧게 한 줄만 적어도 좋아요 (선택)"
              value={reflectionText}
              onChange={(e) => setReflectionText(e.target.value)}
            />
            <button
              type="button"
              className="btn-teal touch-target"
              onClick={() => void handleSaveThought()}
            >
              내 생각 기록하기
            </button>
            {savedNotice && <div className="pill pill-teal">{savedNotice}</div>}
          </section>

          <HintPanel
            hints={activeItem.hints}
            revealedLevel={revealedHint}
            onRevealNext={() => setRevealedHint((prev) => Math.min(3, prev + 1))}
          />
        </aside>
      </div>
    </div>
  );
}
