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
  DILEMMA_THEME_LABELS,
  buildDilemmaOutcome,
  calculateThoughtBalance,
  describeThinkingMirror,
  type CardZone,
  type DilemmaChoice,
  type DilemmaConfig,
  type DilemmaTheme
} from './logic';

const DEFAULT_ITEMS = defaultItemsRaw as unknown as ActivityItem<DilemmaConfig>[];
type ThemeFilter = 'all' | DilemmaTheme;

const THEME_FILTER_LIST: readonly { key: ThemeFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'justice', label: '정의란 무엇인가' },
  { key: 'merit', label: '공정하다는 착각' },
  { key: 'market', label: '돈으로 살 수 없는 것들' },
  { key: 'daily', label: '일상 생각' }
];

function initPlacements(config: DilemmaConfig): Record<string, CardZone> {
  const map: Record<string, CardZone> = {};
  for (const card of config.cards) {
    map[card.id] = 'tray';
  }
  return map;
}

export default function ThoughtDilemmaActivity({ store, childLabel, onExit }: ActivityProps) {
  const [themeFilter, setThemeFilter] = useState<ThemeFilter>('all');
  const [activeItemId, setActiveItemId] = useState<string>(DEFAULT_ITEMS[6]?.id ?? DEFAULT_ITEMS[0].id);

  const filteredItems = useMemo(() => {
    if (themeFilter === 'all') return DEFAULT_ITEMS;
    return DEFAULT_ITEMS.filter((item) => (item.config.theme ?? 'daily') === themeFilter);
  }, [themeFilter]);

  const activeItem = useMemo(
    () =>
      filteredItems.find((item) => item.id === activeItemId) ??
      filteredItems[0] ??
      DEFAULT_ITEMS[0],
    [filteredItems, activeItemId]
  );
  const config = activeItem.config;

  const [placements, setPlacements] = useState<Record<string, CardZone>>(() =>
    initPlacements(config)
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [choice, setChoice] = useState<DilemmaChoice>('undecided');
  const [twistChoice, setTwistChoice] = useState<DilemmaChoice | undefined>(undefined);
  const [reflectionText, setReflectionText] = useState('');
  const [revealedHint, setRevealedHint] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  const resetBoard = useCallback(
    (nextConfig: DilemmaConfig) => {
      setPlacements(initPlacements(nextConfig));
      setSelectedCardId(null);
      setChoice('undecided');
      setTwistChoice(undefined);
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
    const outcome = buildDilemmaOutcome(
      choice,
      reflectionText,
      placements,
      config.twist ? twistChoice : undefined
    );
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
      detail_json: {
        ...outcome.detail_json,
        theme: config.theme ?? 'daily'
      },
      finished_at: new Date().toISOString()
    });
    soundFeedback.playSuccess();
    setSavedNotice(describeThinkingMirror(choice, config.twist ? twistChoice : undefined));
  };

  const cardsInZone = (zone: CardZone) => config.cards.filter((c) => placements[c.id] === zone);
  const itemTheme = config.theme ?? 'daily';
  const showTwist = Boolean(config.twist && choice !== 'undecided');

  return (
    <div className="app-shell">
      <TopBar title="생각 저울 딜레마" subtitle={activeItem.title} showBack onBack={onExit} />

      <div className="activity-workspace">
        <main className="board-pane">
          {/* 책/테마별 필터 */}
          <div className="theme-filter-row" role="tablist" aria-label="책 테마 필터">
            {THEME_FILTER_LIST.map((tf) => (
              <button
                key={tf.key}
                type="button"
                role="tab"
                aria-selected={themeFilter === tf.key}
                className={`theme-filter-pill touch-target ${
                  themeFilter === tf.key ? 'is-active' : ''
                }`}
                onClick={() => {
                  soundFeedback.playTap();
                  setThemeFilter(tf.key);
                  const nextList =
                    tf.key === 'all'
                      ? DEFAULT_ITEMS
                      : DEFAULT_ITEMS.filter((i) => (i.config.theme ?? 'daily') === tf.key);
                  if (nextList.length > 0 && !nextList.some((i) => i.id === activeItemId)) {
                    setActiveItemId(nextList[0].id);
                  }
                }}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="problem-selector-row" role="tablist" aria-label="딜레마 주제 선택">
            {filteredItems.map((item) => (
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
              <span className="pill pill-blue">{DILEMMA_THEME_LABELS[itemTheme]}</span>
              <span className="pill pill-teal">{DIFFICULTY_LABELS[activeItem.difficulty]} · 정답 없는 탐구</span>
              {config.twist && (
                <span className="pill pill-amber">2단계 · 조건이 바뀌면? 포함</span>
              )}
            </div>
          </div>

          <div className="board-card">
            <div className="dilemma-stage">
              <div className="dilemma-story-box">
                <strong>상황 이야기:</strong> {config.situation}
              </div>

              {/* SVG 생각 저울 */}
              <div className="dilemma-svg-wrap">
                <svg viewBox="0 0 760 130" width="100%" height="114" aria-label="생각 저울">
                  <polygon points="380,76 356,120 404,120" fill="#6D597A" />
                  <g
                    style={{
                      transform: `rotate(${balance.tiltDeg}deg)`,
                      transformOrigin: '380px 74px',
                      transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  >
                    <rect x="110" y="68" width="540" height="12" rx="6" fill="#334155" />
                    <circle cx="380" cy="74" r="9" fill="#E9C46A" />
                    <rect x="115" y="36" width="170" height="28" rx="10" fill="#EAF3F8" stroke="#2A6F97" strokeWidth="2.5" />
                    <text x="200" y="55" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1D5373">
                      A쪽 근거 ({balance.countA}장)
                    </text>
                    <rect x="475" y="36" width="170" height="28" rx="10" fill="#E7F6F3" stroke="#2A9D8F" strokeWidth="2.5" />
                    <text x="560" y="55" textAnchor="middle" fontSize="13" fontWeight="800" fill="#207D72">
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
            <h3>1단계 · 내 생각 고르기</h3>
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
                    setSavedNotice(null);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {showTwist && config.twist && (
              <div className="twist-box">
                <div className="twist-badge">2단계 · 조건이 바뀌면?</div>
                <p className="twist-question">{config.twist.question}</p>
                <div className="choice-grid">
                  {(
                    [
                      ['A', config.twist.optionA],
                      ['B', config.twist.optionB],
                      ['undecided', '더 고민해 볼래요']
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`choice-chip touch-target twist-chip ${
                        twistChoice === val ? 'is-selected' : ''
                      }`}
                      onClick={() => {
                        soundFeedback.playTap();
                        setTwistChoice(val);
                        setSavedNotice(null);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              className="reflection-input"
              placeholder="왜 그렇게 생각했나요? 조건이 바뀐 뒤 마음이 달라졌다면 이유도 적어보세요 (선택)"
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
            {savedNotice && <div className="mirror-feedback">{savedNotice}</div>}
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
