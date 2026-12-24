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
import defaultItemsRaw from '../../data/lever-balance.json';
import {
  buildLeverHints,
  calculateLeverTorque,
  generateLeverProblem,
  hasLeverSolution,
  isLeverPuzzleSolved,
  LEVER_POSITIONS,
  type FixedWeight,
  type LeverConfig,
  type LeverTier,
  type PlacedWeight
} from './logic';

const DEFAULT_ITEMS = defaultItemsRaw as unknown as ActivityItem<LeverConfig>[];

function makeInitialWeights(masses: number[]): PlacedWeight[] {
  return masses.map((mass, idx) => ({
    id: `w-${idx}-${mass}`,
    mass,
    position: null
  }));
}

export default function LeverBalanceActivity({ store, childLabel, onExit }: ActivityProps) {
  const [customItems, setCustomItems] = useState<ActivityItem<LeverConfig>[]>([]);
  const [generatedItem, setGeneratedItem] = useState<ActivityItem<LeverConfig> | null>(null);
  const [activeItemId, setActiveItemId] = useState<string>(DEFAULT_ITEMS[0].id);
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);

  const allItems = useMemo(() => [...DEFAULT_ITEMS, ...customItems], [customItems]);

  const activeItem = useMemo(() => {
    if (generatedItem && activeItemId === generatedItem.id) return generatedItem;
    return allItems.find((item) => item.id === activeItemId) ?? DEFAULT_ITEMS[0];
  }, [allItems, activeItemId, generatedItem]);

  const isGeneratedActive = generatedItem !== null && activeItem.id === generatedItem.id;
  const config = activeItem.config;

  const [placedWeights, setPlacedWeights] = useState<PlacedWeight[]>(() =>
    makeInitialWeights(config.availableMasses)
  );
  const [selectedWeightId, setSelectedWeightId] = useState<string | null>(null);
  const [showTorqueFormula, setShowTorqueFormula] = useState(false);
  const [revealedHint, setRevealedHint] = useState(0);
  const [attempts, setAttempts] = useState(1);
  const [solved, setSolved] = useState(false);

  // 출제 모드 상태
  const [creatorFixedPos, setCreatorFixedPos] = useState(-4);
  const [creatorFixedMass, setCreatorFixedMass] = useState(3);
  const [creatorMasses, setCreatorMasses] = useState<number[]>([2, 4]);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  useEffect(() => {
    void store.getCustomItems<LeverConfig>('lever-balance').then(setCustomItems);
  }, [store]);

  const resetBoard = useCallback(
    (nextConfig: LeverConfig, incrementAttempts = false) => {
      setPlacedWeights(makeInitialWeights(nextConfig.availableMasses));
      setSelectedWeightId(null);
      setSolved(false);
      if (incrementAttempts) {
        setAttempts((prev) => prev + 1);
      } else {
        setAttempts(1);
        setRevealedHint(0);
        setShowTorqueFormula(false);
      }
      resetDuration();
    },
    [resetDuration]
  );

  useEffect(() => {
    resetBoard(activeItem.config, false);
  }, [activeItem, resetBoard]);

  const torque = useMemo(
    () => calculateLeverTorque(config.fixedWeights, placedWeights),
    [config.fixedWeights, placedWeights]
  );

  const formulaVisible = showTorqueFormula || revealedHint >= 1;

  const creatorFixedList: FixedWeight[] = useMemo(
    () => [{ mass: creatorFixedMass, position: creatorFixedPos }],
    [creatorFixedMass, creatorFixedPos]
  );

  const creatorSolvable = useMemo(
    () => hasLeverSolution(creatorFixedList, creatorMasses),
    [creatorFixedList, creatorMasses]
  );

  const handlePlaceWeight = async (position: number | null, weightId?: string) => {
    if (solved) return;
    const targetId = weightId ?? selectedWeightId;
    if (!targetId) return;

    // 고정 추가 있는 칸에는 놓을 수 없음
    if (position !== null && config.fixedWeights.some((f) => f.position === position)) {
      soundFeedback.playGentleNotice();
      return;
    }
    // 이미 다른 이동 추가 놓인 칸이면 교체(기존 추를 보관함으로)
    const nextWeights = placedWeights.map((w) => {
      if (w.id === targetId) return { ...w, position };
      if (position !== null && w.position === position) return { ...w, position: null };
      return w;
    });

    soundFeedback.playPlace();
    setPlacedWeights(nextWeights);
    setSelectedWeightId(null);

    if (isLeverPuzzleSolved(config.fixedWeights, nextWeights)) {
      setSolved(true);
      soundFeedback.playSuccess();
      await store.saveResult({
        id: createResultId('lv'),
        child_label: childLabel,
        module_id: 'lever-balance',
        subject: 'science',
        interaction_type: 'simulation',
        item_id: activeItem.id,
        outcome_type: 'solved',
        is_solved: true,
        attempts,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: {
          fixed_count: config.fixedWeights.length,
          placed_count: nextWeights.length,
          generated: isGeneratedActive
        },
        finished_at: new Date().toISOString()
      });
    }
  };

  const handleGenerate = (tier: LeverTier) => {
    soundFeedback.playTap();
    const gen = generateLeverProblem(tier);
    const nextItem: ActivityItem<LeverConfig> = { ...gen, module_id: 'lever-balance' };
    setIsCreatorOpen(false);
    setGeneratedItem(nextItem);
    setActiveItemId(nextItem.id);
  };

  const handleSaveCustom = async () => {
    if (!creatorSolvable) return;
    const newItem: ActivityItem<LeverConfig> = {
      id: `lv-custom-${Date.now()}`,
      module_id: 'lever-balance',
      title: `출제 · 모빌 (추 ${creatorMasses.length}개)`,
      difficulty: 'custom',
      description: `직접 만든 지레 균형 문제예요! 추 ${creatorMasses.length}개를 모두 눈금에 올려 수평을 맞춰보세요.`,
      hints: buildLeverHints(creatorFixedList, creatorMasses),
      config: {
        fixedWeights: creatorFixedList,
        availableMasses: [...creatorMasses]
      },
      is_custom: true
    };
    await store.saveCustomItem(newItem);
    const updated = await store.getCustomItems<LeverConfig>('lever-balance');
    setCustomItems(updated);
    soundFeedback.playSuccess();
    setIsCreatorOpen(false);
    setGeneratedItem(null);
    setActiveItemId(newItem.id);
  };

  const trayWeights = placedWeights.filter((w) => w.position === null);
  const posToX = (pos: number) => 400 + pos * 62;

  return (
    <div className="app-shell">
      <TopBar title="지레 · 모빌 균형" subtitle={activeItem.title} showBack onBack={onExit} />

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
                onClick={() => {
                  soundFeedback.playTap();
                  setIsCreatorOpen(false);
                  setGeneratedItem(null);
                  setActiveItemId(item.id);
                }}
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
              + 모빌 만들기
            </button>
          </div>

          {isCreatorOpen ? (
            <section className="creator-panel" aria-label="나만의 지레 모빌 만들기">
              <h2 style={{ margin: 0 }}>나만의 지레 균형 문제 만들기</h2>
              <p className="side-desc">
                왼쪽 고정 추와 사용할 추를 정하면 수평을 맞출 수 있는 문제인지 자동으로 확인해요.
              </p>

              <div className="creator-field">
                <label>고정 추 위치 (왼쪽 1~5칸)</label>
                <div className="choice-grid">
                  {[-5, -4, -3, -2, -1].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`choice-chip touch-target ${creatorFixedPos === p ? 'is-selected' : ''}`}
                      onClick={() => setCreatorFixedPos(p)}
                    >
                      왼 {Math.abs(p)}칸
                    </button>
                  ))}
                </div>
              </div>

              <div className="creator-field">
                <label>고정 추 무게 (1~6)</label>
                <div className="choice-grid">
                  {[1, 2, 3, 4, 5, 6].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`choice-chip touch-target ${creatorFixedMass === m ? 'is-selected' : ''}`}
                      onClick={() => setCreatorFixedMass(m)}
                    >
                      무게 {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="creator-field">
                <label>사용할 추 목록 (최대 3개, 탭해서 추가/제거)</label>
                <div className="choice-grid">
                  {[1, 2, 3, 4, 5, 6].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="choice-chip touch-target"
                      disabled={creatorMasses.length >= 3}
                      onClick={() => {
                        soundFeedback.playTap();
                        setCreatorMasses((prev) => [...prev, m]);
                      }}
                    >
                      + 무게 {m}
                    </button>
                  ))}
                </div>
                <div className="coin-row" style={{ marginTop: 6 }}>
                  {creatorMasses.map((m, idx) => (
                    <button
                      key={`${m}-${idx}`}
                      type="button"
                      className="pill pill-amber touch-target"
                      onClick={() =>
                        setCreatorMasses((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      무게 {m} ×
                    </button>
                  ))}
                </div>
              </div>

              {creatorSolvable ? (
                <div className="pill pill-teal" style={{ alignSelf: 'flex-start' }}>
                  수평을 맞출 수 있는 멋진 문제예요!
                </div>
              ) : (
                <div className="pill pill-coral" style={{ alignSelf: 'flex-start' }}>
                  이 추 조합으로는 수평을 만들 수 없어요. 추 무게나 개수를 조정해 보세요.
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
                  disabled={!creatorSolvable}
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
                  <span className="pill pill-teal">남은 추 {trayWeights.length}개</span>
                  <span className={`pill ${torque.status === 'balanced' ? 'pill-teal' : 'pill-amber'}`}>
                    {torque.status === 'balanced'
                      ? '현재 수평!'
                      : torque.status === 'left-down'
                      ? '왼쪽으로 기울어져 있어요'
                      : '오른쪽으로 기울어져 있어요'}
                  </span>
                </div>
                {formulaVisible && (
                  <span className="pill pill-blue">
                    왼쪽 힘 {torque.leftTorque} · 오른쪽 힘 {torque.rightTorque}
                  </span>
                )}
              </div>

              <div className="board-card">
                <div className="lever-stage">
                  {/* SVG 지레 보드 */}
                  <div className="lever-svg-wrap">
                    <svg viewBox="0 0 800 260" width="100%" height="100%" style={{ maxHeight: 280 }} aria-label="지레 시뮬레이션">
                      {/* 받침점 삼각형 */}
                      <polygon points="400,152 364,232 436,232" fill="#2A6F97" />
                      <rect x="310" y="230" width="180" height="16" rx="8" fill="#1D5373" />

                      {/* 회전하는 지레 막대 */}
                      <g
                        style={{
                          transform: `rotate(${torque.tiltDeg}deg)`,
                          transformOrigin: '400px 150px',
                          transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)'
                        }}
                      >
                        <rect x="70" y="142" width="660" height="16" rx="8" fill="#334155" />
                        <circle cx="400" cy="150" r="10" fill="#F4A261" />

                        {/* 눈금 표시 (-5..-1, 1..5) */}
                        {LEVER_POSITIONS.map((pos) => {
                          const x = posToX(pos);
                          return (
                            <g key={pos} transform={`translate(${x}, 150)`}>
                              <line x1="0" y1="-10" x2="0" y2="10" stroke="#FAF8F3" strokeWidth="3" />
                              <text y="28" textAnchor="middle" fontSize="14" fontWeight="800" fill="#475569">
                                {Math.abs(pos)}
                              </text>
                            </g>
                          );
                        })}

                        {/* 고정 추 */}
                        {config.fixedWeights.map((fw, idx) => {
                          const x = posToX(fw.position);
                          return (
                            <g key={`fixed-${idx}`} transform={`translate(${x}, 110)`}>
                              <rect x="-24" y="-14" width="48" height="44" rx="10" fill="#475569" stroke="#1E293B" strokeWidth="3" />
                              <text textAnchor="middle" y="14" fontSize="18" fontWeight="900" fill="#FFFFFF">
                                {fw.mass}
                              </text>
                              {formulaVisible && (
                                <text textAnchor="middle" y="-22" fontSize="12" fontWeight="800" fill="#1E293B">
                                  {fw.mass}×{Math.abs(fw.position)}={fw.mass * Math.abs(fw.position)}
                                </text>
                              )}
                            </g>
                          );
                        })}

                        {/* 사용자가 올린 추 */}
                        {placedWeights
                          .filter((w) => w.position !== null)
                          .map((pw) => {
                            const pos = pw.position!;
                            const x = posToX(pos);
                            return (
                              <g
                                key={pw.id}
                                transform={`translate(${x}, 110)`}
                                style={{ cursor: 'pointer' }}
                                onClick={() => void handlePlaceWeight(null, pw.id)}
                              >
                                <rect x="-24" y="-14" width="48" height="44" rx="10" fill="#E76F51" stroke="#B44226" strokeWidth="3" />
                                <text textAnchor="middle" y="14" fontSize="18" fontWeight="900" fill="#FFFFFF">
                                  {pw.mass}
                                </text>
                                {formulaVisible && (
                                  <text textAnchor="middle" y="-22" fontSize="12" fontWeight="800" fill="#B44226">
                                    {pw.mass}×{Math.abs(pos)}={pw.mass * Math.abs(pos)}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                      </g>
                    </svg>
                  </div>

                  {/* 눈금 선택 슬롯 (48px+ 터치 타깃) */}
                  <div className="lever-slots-row" aria-label="지레 눈금 선택">
                    {LEVER_POSITIONS.map((pos) => {
                      const fixed = config.fixedWeights.find((f) => f.position === pos);
                      const placed = placedWeights.find((p) => p.position === pos);
                      return (
                        <button
                          key={pos}
                          type="button"
                          className={`lever-slot-btn touch-target ${
                            fixed ? 'is-fixed' : placed ? 'is-placed' : selectedWeightId ? 'is-ready' : ''
                          }`}
                          disabled={Boolean(fixed)}
                          onClick={() => {
                            if (placed && !selectedWeightId) {
                              void handlePlaceWeight(null, placed.id);
                            } else {
                              void handlePlaceWeight(pos);
                            }
                          }}
                        >
                          <span className="lever-slot-label">
                            {pos < 0 ? `왼${Math.abs(pos)}` : `오른${pos}`}
                          </span>
                          <span className="lever-slot-val">
                            {fixed ? `고정 ${fixed.mass}` : placed ? `추 ${placed.mass}` : '+'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 추 보관함 */}
                  <div className="coin-tray">
                    <div className="coin-tray-header">
                      <span>놓을 추 보관함 ({trayWeights.length}개 남음)</span>
                      <span>
                        {selectedWeightId
                          ? '놓을 눈금 칸을 탭하세요'
                          : '추를 탭해 고른 뒤 위 눈금 칸을 탭하세요 (올린 추를 탭하면 돌아와요)'}
                      </span>
                    </div>
                    <div className="coin-row">
                      {trayWeights.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          className={`weight-chip touch-target ${
                            selectedWeightId === w.id ? 'is-selected' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            soundFeedback.playTap();
                            setSelectedWeightId((prev) => (prev === w.id ? null : w.id));
                          }}
                        >
                          무게 {w.mass}
                        </button>
                      ))}
                      {trayWeights.length === 0 && (
                        <span className="hint-empty">모든 추를 지레에 올렸어요!</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>

        <aside className="side-pane">
          <section className="side-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>실험 안내</h3>
              <button
                type="button"
                className="btn-secondary touch-target"
                style={{ padding: '0 14px', fontSize: '0.9rem' }}
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard(config, true);
                }}
              >
                처음부터
              </button>
            </div>
            <p className="side-desc">{activeItem.description}</p>
            <button
              type="button"
              className="btn-outline touch-target"
              style={{
                borderColor: formulaVisible ? '#2A9D8F' : undefined,
                background: formulaVisible ? '#E7F6F3' : undefined,
                color: formulaVisible ? '#207D72' : undefined
              }}
              onClick={() => {
                soundFeedback.playTap();
                setShowTorqueFormula((prev) => !prev);
              }}
            >
              {formulaVisible ? '무게 × 거리 표시 켜짐' : '무게 × 거리 눈으로 보기'}
            </button>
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

          <HintPanel
            hints={activeItem.hints}
            revealedLevel={revealedHint}
            onRevealNext={() => {
              setRevealedHint((prev) => {
                const next = Math.min(3, prev + 1);
                if (next >= 1) setShowTorqueFormula(true);
                return next;
              });
            }}
          />
        </aside>
      </div>

      {solved && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="수평 성공">
          <div className="modal-card">
            <h2>완벽하게 수평을 맞췄어요!</h2>
            <p>
              왼쪽 힘({torque.leftTorque})과 오른쪽 힘({torque.rightTorque})이 똑같아졌어요!
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard(config, true);
                }}
              >
                다시 해보기
              </button>
              <button
                type="button"
                className="btn-primary touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  const idx = allItems.findIndex((i) => i.id === activeItem.id);
                  const next = allItems[(idx + 1) % allItems.length];
                  setGeneratedItem(null);
                  setActiveItemId(next.id);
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
