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
import defaultItemsRaw from '../../data/water-jug.json';
import {
  applyWaterJugAction,
  buildWaterJugHints,
  describeWaterJugAction,
  generateWaterJugProblem,
  isWaterJugSolved,
  solveWaterJugBFS,
  type WaterJugAction,
  type WaterJugConfig,
  type WaterJugState,
  type WaterJugTier
} from './logic';

const DEFAULT_ITEMS = defaultItemsRaw as unknown as ActivityItem<WaterJugConfig>[];

interface StepRecord {
  step: number;
  label: string;
  a: number;
  b: number;
}

export default function WaterJugActivity({ store, childLabel, onExit }: ActivityProps) {
  const [customItems, setCustomItems] = useState<ActivityItem<WaterJugConfig>[]>([]);
  const [generatedItem, setGeneratedItem] = useState<ActivityItem<WaterJugConfig> | null>(null);
  const [activeItemId, setActiveItemId] = useState<string>(DEFAULT_ITEMS[2]?.id ?? DEFAULT_ITEMS[0].id);
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);

  // 진행 상태
  const [jugState, setJugState] = useState<WaterJugState>({ a: 0, b: 0 });
  const [selectedJug, setSelectedJug] = useState<'a' | 'b' | null>(null);
  const [history, setHistory] = useState<StepRecord[]>([]);
  const [revealedHint, setRevealedHint] = useState(0);
  const [attempts, setAttempts] = useState(1);
  const [solvedMessage, setSolvedMessage] = useState<string | null>(null);

  // 출제 모드
  const [creatorCapA, setCreatorCapA] = useState(3);
  const [creatorCapB, setCreatorCapB] = useState(7);
  const [creatorTarget, setCreatorTarget] = useState(5);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  useEffect(() => {
    void store.getCustomItems<WaterJugConfig>('water-jug').then(setCustomItems);
  }, [store]);

  const allItems = useMemo(() => [...DEFAULT_ITEMS, ...customItems], [customItems]);

  const activeItem = useMemo(() => {
    if (generatedItem && activeItemId === generatedItem.id) return generatedItem;
    return allItems.find((item) => item.id === activeItemId) ?? DEFAULT_ITEMS[0];
  }, [allItems, activeItemId, generatedItem]);

  const isGeneratedActive = generatedItem !== null && activeItem.id === generatedItem.id;
  const config = activeItem.config;

  const bfsInfo = useMemo(
    () => solveWaterJugBFS(config.capA, config.capB, config.target),
    [config.capA, config.capB, config.target]
  );

  const creatorCheck = useMemo(
    () => solveWaterJugBFS(creatorCapA, creatorCapB, creatorTarget),
    [creatorCapA, creatorCapB, creatorTarget]
  );

  const resetBoard = useCallback(
    (incrementAttempts = false) => {
      setJugState({ a: 0, b: 0 });
      setSelectedJug(null);
      setHistory([]);
      setSolvedMessage(null);
      if (incrementAttempts) {
        setAttempts((prev) => prev + 1);
      } else {
        setAttempts(1);
        setRevealedHint(0);
      }
      resetDuration();
    },
    [resetDuration]
  );

  const handleSelectItem = (itemId: string) => {
    soundFeedback.playTap();
    setIsCreatorOpen(false);
    setGeneratedItem(null);
    setActiveItemId(itemId);
    resetBoard(false);
  };

  const handleGenerate = (tier: WaterJugTier) => {
    soundFeedback.playTap();
    const prevKey = `${config.capA}-${config.capB}-${config.target}`;
    const gen = generateWaterJugProblem(tier, prevKey);
    const nextItem: ActivityItem<WaterJugConfig> = { ...gen, module_id: 'water-jug' };
    setIsCreatorOpen(false);
    setGeneratedItem(nextItem);
    setActiveItemId(nextItem.id);
    resetBoard(false);
  };

  const performAction = useCallback(
    async (action: WaterJugAction) => {
      if (solvedMessage) return;
      const next = applyWaterJugAction(jugState, action, config.capA, config.capB);
      if (next.a === jugState.a && next.b === jugState.b) {
        soundFeedback.playGentleNotice();
        return;
      }

      soundFeedback.playPlace();
      setJugState(next);
      setSelectedJug(null);
      const nextStep = history.length + 1;
      setHistory((prev) => [
        {
          step: nextStep,
          label: describeWaterJugAction(action, config.capA, config.capB),
          a: next.a,
          b: next.b
        },
        ...prev
      ]);

      if (isWaterJugSolved(next, config.target)) {
        soundFeedback.playSuccess();
        const msg =
          nextStep <= bfsInfo.minSteps
            ? `최소 이동(${bfsInfo.minSteps}번)으로 정확히 ${config.target}L를 만들어냈어요!`
            : `총 ${nextStep}번 옮겨서 ${config.target}L를 완성했어요!`;
        setSolvedMessage(msg);

        await store.saveResult({
          id: createResultId('wj'),
          child_label: childLabel,
          module_id: 'water-jug',
          subject: 'math',
          interaction_type: 'puzzle',
          item_id: activeItem.id,
          outcome_type: 'solved',
          is_solved: true,
          attempts,
          duration_sec: getDurationSec(),
          max_hint_level: revealedHint,
          detail_json: {
            cap_a: config.capA,
            cap_b: config.capB,
            target: config.target,
            steps: nextStep,
            min_steps: bfsInfo.minSteps,
            generated: isGeneratedActive
          },
          finished_at: new Date().toISOString()
        });
      }
    },
    [
      solvedMessage,
      jugState,
      config,
      history.length,
      bfsInfo.minSteps,
      store,
      childLabel,
      activeItem.id,
      attempts,
      getDurationSec,
      revealedHint,
      isGeneratedActive
    ]
  );

  const handleJugTap = (jug: 'a' | 'b') => {
    if (solvedMessage) return;
    if (selectedJug === null) {
      soundFeedback.playTap();
      setSelectedJug(jug);
      return;
    }
    if (selectedJug === jug) {
      setSelectedJug(null);
      return;
    }
    void performAction(selectedJug === 'a' ? 'pour-a-to-b' : 'pour-b-to-a');
  };

  const handleSaveCustom = async () => {
    if (!creatorCheck.solvable) return;
    const newItem: ActivityItem<WaterJugConfig> = {
      id: `wj-custom-${Date.now()}`,
      module_id: 'water-jug',
      title: `출제 · ${creatorCapA}L, ${creatorCapB}L → ${creatorTarget}L`,
      difficulty: 'custom',
      description: `직접 만든 물통 문제예요! ${creatorCapA}L와 ${creatorCapB}L 물통으로 정확히 ${creatorTarget}L를 만들어 보세요.`,
      hints: buildWaterJugHints(creatorCapA, creatorCapB, creatorTarget),
      config: { capA: creatorCapA, capB: creatorCapB, target: creatorTarget },
      is_custom: true
    };
    await store.saveCustomItem(newItem);
    const updated = await store.getCustomItems<WaterJugConfig>('water-jug');
    setCustomItems(updated);
    soundFeedback.playSuccess();
    setIsCreatorOpen(false);
    setGeneratedItem(null);
    setActiveItemId(newItem.id);
    resetBoard(false);
  };

  // SVG 물통 높이 계산 (최대 용량 비례)
  const maxCap = Math.max(config.capA, config.capB, 1);
  const maxBodyH = 190;
  const bodyHA = Math.max(100, Math.round((config.capA / maxCap) * maxBodyH));
  const bodyHB = Math.max(100, Math.round((config.capB / maxCap) * maxBodyH));
  const baseY = 248;
  const fillHA = config.capA > 0 ? (jugState.a / config.capA) * bodyHA : 0;
  const fillHB = config.capB > 0 ? (jugState.b / config.capB) * bodyHB : 0;

  return (
    <div className="app-shell">
      <TopBar title="물통 옮겨 담기" subtitle={activeItem.title} showBack onBack={onExit} />

      <div className="activity-workspace">
        <main className="board-pane">
          <div className="problem-selector-row" role="tablist" aria-label="문제 선택">
            {allItems.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={!isCreatorOpen && activeItem.id === item.id}
                className={`problem-tab touch-target ${
                  !isCreatorOpen && activeItem.id === item.id ? 'is-active' : ''
                }`}
                onClick={() => handleSelectItem(item.id)}
              >
                {item.title}
              </button>
            ))}
            <button
              type="button"
              className={`problem-tab is-creator touch-target ${isCreatorOpen ? 'is-active' : ''}`}
              onClick={() => {
                soundFeedback.playTap();
                setIsCreatorOpen(true);
              }}
            >
              + 문제 만들기
            </button>
          </div>

          {isCreatorOpen ? (
            <section className="creator-panel" aria-label="물통 문제 만들기">
              <h2 style={{ margin: 0 }}>나만의 물통 문제 만들기</h2>
              <p className="side-desc">
                두 물통의 크기와 목표 용량을 정하면 풀 수 있는 문제인지 자동으로 확인해 줘요.
              </p>

              <div className="creator-field">
                <label htmlFor="jug-a-range">물통 A 용량 (2~9L)</label>
                <div className="creator-range-row">
                  <input
                    id="jug-a-range"
                    type="range"
                    min={2}
                    max={9}
                    value={creatorCapA}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setCreatorCapA(next);
                      const maxT = Math.max(next, creatorCapB);
                      if (creatorTarget > maxT) setCreatorTarget(maxT);
                    }}
                  />
                  <span className="creator-value-pill">{creatorCapA}L</span>
                </div>
              </div>

              <div className="creator-field">
                <label htmlFor="jug-b-range">물통 B 용량 (3~10L)</label>
                <div className="creator-range-row">
                  <input
                    id="jug-b-range"
                    type="range"
                    min={3}
                    max={10}
                    value={creatorCapB}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setCreatorCapB(next);
                      const maxT = Math.max(creatorCapA, next);
                      if (creatorTarget > maxT) setCreatorTarget(maxT);
                    }}
                  />
                  <span className="creator-value-pill">{creatorCapB}L</span>
                </div>
              </div>

              <div className="creator-field">
                <label htmlFor="jug-target-range">목표 물의 양 (1~{Math.max(creatorCapA, creatorCapB)}L)</label>
                <div className="creator-range-row">
                  <input
                    id="jug-target-range"
                    type="range"
                    min={1}
                    max={Math.max(creatorCapA, creatorCapB)}
                    value={creatorTarget}
                    onChange={(e) => setCreatorTarget(Number(e.target.value))}
                  />
                  <span className="creator-value-pill">{creatorTarget}L</span>
                </div>
              </div>

              {creatorCheck.solvable ? (
                <div className="pill pill-teal" style={{ alignSelf: 'flex-start' }}>
                  풀 수 있는 문제예요! 최소 {creatorCheck.minSteps}번 만에 만들 수 있어요.
                </div>
              ) : (
                <div className="pill pill-coral" style={{ alignSelf: 'flex-start' }}>
                  이 조합으로는 {creatorTarget}L를 만들 수 없어요. 물통 크기나 목표량을 바꿔보세요.
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary touch-target"
                  onClick={() => setIsCreatorOpen(false)}
                >
                  취소
                </button>
                <button
                  type="button"
                  className="btn-primary touch-target"
                  disabled={!creatorCheck.solvable}
                  onClick={() => void handleSaveCustom()}
                >
                  저장하고 시작하기
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="rule-banner">
                <div className="rule-badges">
                  <span className="pill pill-blue">{DIFFICULTY_LABELS[activeItem.difficulty]}</span>
                  <span className="pill pill-teal">
                    물통 A {config.capA}L · 물통 B {config.capB}L
                  </span>
                  <span className="pill pill-amber">목표: 정확히 {config.target}L 만들기</span>
                </div>
                <span className="pill pill-blue">
                  이동 {history.length}회 · 최소 {bfsInfo.minSteps}회
                </span>
              </div>

              <div className="board-card">
                <div className="jug-stage">
                  <div className="jug-svg-wrap">
                    <svg viewBox="0 0 720 290" width="100%" height="100%" style={{ maxHeight: 320 }} aria-label="물통 두 개">
                      {/* 물통 A */}
                      <g
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleJugTap('a')}
                        role="button"
                        aria-label={`물통 A 현재 ${jugState.a}L`}
                      >
                        <rect
                          x="140"
                          y={baseY - bodyHA}
                          width="140"
                          height={bodyHA}
                          rx="16"
                          fill="#F8FAFC"
                          stroke={selectedJug === 'a' ? '#E76F51' : '#2A6F97'}
                          strokeWidth={selectedJug === 'a' ? 5 : 3.5}
                        />
                        <rect
                          x="143"
                          y={baseY - fillHA}
                          width="134"
                          height={Math.max(0, fillHA - 2)}
                          rx="12"
                          fill={jugState.a === config.target ? '#2A9D8F' : '#4EA8DE'}
                          style={{ transition: 'all 0.35s ease' }}
                        />
                        <text x="210" y={baseY + 28} textAnchor="middle" fontSize="18" fontWeight="800" fill="#1E293B">
                          물통 A ({jugState.a}L / {config.capA}L)
                        </text>
                        <text x="210" y={baseY - bodyHA - 12} textAnchor="middle" fontSize="14" fontWeight="700" fill="#475569">
                          {selectedJug === 'a' ? '선택됨 · 물통 B를 탭해 붓기' : '탭해서 선택'}
                        </text>
                      </g>

                      {/* 중앙 화살표 안내 */}
                      <text x="360" y="155" textAnchor="middle" fontSize="26" fontWeight="800" fill="#94A3B8">
                        ⇄
                      </text>

                      {/* 물통 B */}
                      <g
                        style={{ cursor: 'pointer' }}
                        onClick={() => handleJugTap('b')}
                        role="button"
                        aria-label={`물통 B 현재 ${jugState.b}L`}
                      >
                        <rect
                          x="440"
                          y={baseY - bodyHB}
                          width="140"
                          height={bodyHB}
                          rx="16"
                          fill="#F8FAFC"
                          stroke={selectedJug === 'b' ? '#E76F51' : '#2A9D8F'}
                          strokeWidth={selectedJug === 'b' ? 5 : 3.5}
                        />
                        <rect
                          x="443"
                          y={baseY - fillHB}
                          width="134"
                          height={Math.max(0, fillHB - 2)}
                          rx="12"
                          fill={jugState.b === config.target ? '#2A9D8F' : '#38BDF8'}
                          style={{ transition: 'all 0.35s ease' }}
                        />
                        <text x="510" y={baseY + 28} textAnchor="middle" fontSize="18" fontWeight="800" fill="#1E293B">
                          물통 B ({jugState.b}L / {config.capB}L)
                        </text>
                        <text x="510" y={baseY - bodyHB - 12} textAnchor="middle" fontSize="14" fontWeight="700" fill="#475569">
                          {selectedJug === 'b' ? '선택됨 · 물통 A를 탭해 붓기' : '탭해서 선택'}
                        </text>
                      </g>
                    </svg>
                  </div>

                  {/* 하단 큰 조작 버튼 6개 (모두 48px+ 터치 타깃) */}
                  <div className="jug-controls-grid">
                    <button
                      type="button"
                      className="btn-primary touch-target"
                      disabled={jugState.a === config.capA}
                      onClick={() => void performAction('fill-a')}
                    >
                      A({config.capA}L) 채우기
                    </button>
                    <button
                      type="button"
                      className="btn-teal touch-target"
                      disabled={jugState.a === 0 || jugState.b === config.capB}
                      onClick={() => void performAction('pour-a-to-b')}
                    >
                      A → B 붓기
                    </button>
                    <button
                      type="button"
                      className="btn-primary touch-target"
                      disabled={jugState.b === config.capB}
                      onClick={() => void performAction('fill-b')}
                    >
                      B({config.capB}L) 채우기
                    </button>
                    <button
                      type="button"
                      className="btn-secondary touch-target"
                      disabled={jugState.a === 0}
                      onClick={() => void performAction('empty-a')}
                    >
                      A 비우기
                    </button>
                    <button
                      type="button"
                      className="btn-teal touch-target"
                      disabled={jugState.b === 0 || jugState.a === config.capA}
                      onClick={() => void performAction('pour-b-to-a')}
                    >
                      B → A 붓기
                    </button>
                    <button
                      type="button"
                      className="btn-secondary touch-target"
                      disabled={jugState.b === 0}
                      onClick={() => void performAction('empty-b')}
                    >
                      B 비우기
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>

        <aside className="side-pane">
          <section className="side-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>문제 안내</h3>
              <button
                type="button"
                className="btn-secondary touch-target"
                style={{ padding: '0 14px', fontSize: '0.9rem' }}
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard(true);
                }}
              >
                처음부터
              </button>
            </div>
            <p className="side-desc">{activeItem.description}</p>
            <div className="gen-row">
              <span className="gen-label">새 문제 뽑기</span>
              <div className="gen-btns">
                {(['beginner', 'standard', 'challenge'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className="btn-outline touch-target gen-btn"
                    onClick={() => handleGenerate(tier)}
                  >
                    {tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전'}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="side-card">
            <h3>옮긴 기록</h3>
            {history.length === 0 ? (
              <p className="hint-empty">물통을 채우거나 부으면 이곳에 순서대로 기록돼요.</p>
            ) : (
              <div className="history-list">
                {history.map((rec) => (
                  <div key={rec.step} className="history-row">
                    <span>
                      <strong>{rec.step}회</strong> · {rec.label} → A {rec.a}L / B {rec.b}L
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <HintPanel
            hints={activeItem.hints}
            revealedLevel={revealedHint}
            onRevealNext={() => setRevealedHint((prev) => Math.min(3, prev + 1))}
          />
        </aside>
      </div>

      {solvedMessage && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="목표 용량 완성">
          <div className="modal-card">
            <h2>정확히 {config.target}L를 만들었어요!</h2>
            <p>{solvedMessage}</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard(true);
                }}
              >
                다시 해보기
              </button>
              <button
                type="button"
                className="btn-primary touch-target"
                onClick={() => {
                  const idx = allItems.findIndex((i) => i.id === activeItem.id);
                  const next = allItems[(idx + 1) % allItems.length];
                  handleSelectItem(next.id);
                }}
              >
                다음 문제 풀기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
