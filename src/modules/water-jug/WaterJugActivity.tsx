import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DIFFICULTY_LABELS,
  type ActivityItem,
  type ActivityProps
} from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { consumePendingItemId } from '../../core/pendingItem';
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
  const [activeItemId, setActiveItemId] = useState<string>(() => consumePendingItemId(DEFAULT_ITEMS[2]?.id ?? DEFAULT_ITEMS[0].id));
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
  const maxBodyH = 178;
  const bodyHA = Math.max(96, Math.round((config.capA / maxCap) * maxBodyH));
  const bodyHB = Math.max(96, Math.round((config.capB / maxCap) * maxBodyH));
  const baseY = 238;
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
              + 친구에게 낼 문제 만들기
            </button>
          </div>

          {isCreatorOpen ? (
            <section className="creator-panel" aria-label="물통 문제 만들기">
              <h2 style={{ margin: 0 }}>친구에게 낼 물통 문제 만들기</h2>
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
                      <defs>
                        {/* 바닥 그림자 */}
                        <radialGradient id="jug-floor-shadow" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#1E293B" stopOpacity="0.22" />
                          <stop offset="68%" stopColor="#1E293B" stopOpacity="0.08" />
                          <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
                        </radialGradient>

                        {/* 투명 유리 원통 질감 */}
                        <linearGradient id="jug-glass-wall" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
                          <stop offset="18%" stopColor="#E6F2FA" stopOpacity="0.32" />
                          <stop offset="55%" stopColor="#F8FCFF" stopOpacity="0.16" />
                          <stop offset="86%" stopColor="#B8D4E8" stopOpacity="0.32" />
                          <stop offset="100%" stopColor="#8BB4D0" stopOpacity="0.48" />
                        </linearGradient>

                        {/* 일반 물 입체 원통 그라데이션 */}
                        <linearGradient id="jug-water-blue" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#2679AD" />
                          <stop offset="28%" stopColor="#66C6F4" />
                          <stop offset="62%" stopColor="#3AA3D9" />
                          <stop offset="100%" stopColor="#1C6391" />
                        </linearGradient>
                        <radialGradient id="jug-water-top-blue" cx="40%" cy="40%" r="65%">
                          <stop offset="0%" stopColor="#B5E7FF" />
                          <stop offset="60%" stopColor="#65C4F2" />
                          <stop offset="100%" stopColor="#359AD0" />
                        </radialGradient>

                        {/* 목표 달성 물 입체 그라데이션 (에메랄드 틸) */}
                        <linearGradient id="jug-water-teal" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#19786C" />
                          <stop offset="28%" stopColor="#5CD6C7" />
                          <stop offset="62%" stopColor="#2A9D8F" />
                          <stop offset="100%" stopColor="#145E55" />
                        </linearGradient>
                        <radialGradient id="jug-water-top-teal" cx="40%" cy="40%" r="65%">
                          <stop offset="0%" stopColor="#B6F3EA" />
                          <stop offset="60%" stopColor="#56CFC0" />
                          <stop offset="100%" stopColor="#248B7F" />
                        </radialGradient>

                        {/* 부드러운 드롭 섀도 */}
                        <filter id="jug-soft-shadow" x="-15%" y="-15%" width="130%" height="135%">
                          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#1E293B" floodOpacity="0.14" />
                        </filter>
                      </defs>

                      {/* 실험대 바닥 은은한 선 */}
                      <line x1="60" y1={baseY + 12} x2="660" y2={baseY + 12} stroke="#DFD8C8" strokeWidth="2" strokeLinecap="round" />

                      {/* 물통 A, B 공통 렌더링 */}
                      {(
                        [
                          {
                            key: 'a' as const,
                            label: '물통 A',
                            cx: 205,
                            cap: config.capA,
                            val: jugState.a,
                            bodyH: bodyHA,
                            fillH: fillHA,
                            accent: '#2A6F97'
                          },
                          {
                            key: 'b' as const,
                            label: '물통 B',
                            cx: 515,
                            cap: config.capB,
                            val: jugState.b,
                            bodyH: bodyHB,
                            fillH: fillHB,
                            accent: '#2A9D8F'
                          }
                        ] as const
                      ).map((jug) => {
                        const rx = 70;
                        const ry = 11;
                        const leftX = jug.cx - rx;
                        const topY = baseY - jug.bodyH;
                        const waterY = baseY - jug.fillH;
                        const isTargetHit = jug.val === config.target;
                        const isSelected = selectedJug === jug.key;
                        const showTargetGuide = config.target <= jug.cap;
                        const targetY = baseY - (config.target / jug.cap) * jug.bodyH;

                        return (
                          <g
                            key={jug.key}
                            style={{ cursor: 'pointer' }}
                            onClick={() => handleJugTap(jug.key)}
                            role="button"
                            aria-label={`${jug.label} 현재 ${jug.val}L`}
                          >
                            {/* 바닥 그림자 */}
                            <ellipse cx={jug.cx} cy={baseY + 10} rx={rx + 12} ry="11" fill="url(#jug-floor-shadow)" />

                            {/* 선택 시 하이라이트 외곽 링 */}
                            {isSelected && (
                              <rect
                                x={leftX - 8}
                                y={topY - 16}
                                width={rx * 2 + 16}
                                height={jug.bodyH + 34}
                                rx="24"
                                fill="rgba(231, 111, 81, 0.08)"
                                stroke="#E76F51"
                                strokeWidth="3.5"
                                strokeDasharray="8 5"
                              />
                            )}

                            {/* 비커 뒷면 상단 림 & 유리 배경 */}
                            <ellipse
                              cx={jug.cx}
                              cy={topY}
                              rx={rx}
                              ry={ry}
                              fill="#EBF4FA"
                              stroke={isSelected ? '#E76F51' : jug.accent}
                              strokeWidth="2.5"
                            />
                            <rect
                              x={leftX}
                              y={topY}
                              width={rx * 2}
                              height={jug.bodyH}
                              fill="#F7FBFE"
                            />
                            <ellipse
                              cx={jug.cx}
                              cy={baseY}
                              rx={rx}
                              ry={ry}
                              fill="#DCEAF4"
                            />

                            {/* 입체 물 기둥 + 수면 타원(메니스커스) */}
                            {jug.val > 0 && (
                              <g>
                                {/* 바닥 물 타원 */}
                                <ellipse
                                  cx={jug.cx}
                                  cy={baseY - 1}
                                  rx={rx - 3}
                                  ry={ry - 2}
                                  fill={isTargetHit ? '#156057' : '#1E6996'}
                                />
                                {/* 물 원통 몸체 */}
                                <rect
                                  x={leftX + 3}
                                  y={waterY}
                                  width={(rx - 3) * 2}
                                  height={Math.max(0, jug.fillH - 1)}
                                  fill={isTargetHit ? 'url(#jug-water-teal)' : 'url(#jug-water-blue)'}
                                  style={{ transition: 'all 0.38s cubic-bezier(0.22, 1, 0.36, 1)' }}
                                />
                                {/* 물 표면 타원 (입체 수면) */}
                                <ellipse
                                  cx={jug.cx}
                                  cy={waterY}
                                  rx={rx - 3}
                                  ry={ry - 2}
                                  fill={isTargetHit ? 'url(#jug-water-top-teal)' : 'url(#jug-water-top-blue)'}
                                  stroke="rgba(255, 255, 255, 0.72)"
                                  strokeWidth="1.6"
                                  style={{ transition: 'all 0.38s cubic-bezier(0.22, 1, 0.36, 1)' }}
                                />
                                {/* 물속 은은한 기포 장식 */}
                                {jug.fillH > 28 && (
                                  <g opacity="0.45">
                                    <circle cx={jug.cx - 26} cy={waterY + 18} r="3.5" fill="#FFFFFF" />
                                    <circle cx={jug.cx + 18} cy={waterY + 26} r="2.5" fill="#FFFFFF" />
                                    {jug.fillH > 54 && (
                                      <circle cx={jug.cx - 10} cy={waterY + 42} r="2.2" fill="#FFFFFF" />
                                    )}
                                  </g>
                                )}
                              </g>
                            )}

                            {/* 목표 눈금 가이드 점선 */}
                            {showTargetGuide && (
                              <g aria-hidden="true">
                                <line
                                  x1={leftX + 2}
                                  y1={targetY}
                                  x2={leftX + rx * 2 - 2}
                                  y2={targetY}
                                  stroke={isTargetHit ? '#0F766E' : '#D97706'}
                                  strokeWidth="2.2"
                                  strokeDasharray="6 4"
                                />
                                <rect
                                  x={jug.key === 'a' ? leftX - 54 : leftX + rx * 2 + 6}
                                  y={targetY - 11}
                                  width="48"
                                  height="22"
                                  rx="8"
                                  fill={isTargetHit ? '#2A9D8F' : '#FEF3C7'}
                                  stroke={isTargetHit ? '#19786C' : '#E9A825'}
                                  strokeWidth="1.5"
                                />
                                <text
                                  x={jug.key === 'a' ? leftX - 30 : leftX + rx * 2 + 30}
                                  y={targetY + 4}
                                  textAnchor="middle"
                                  fontSize="11.5"
                                  fontWeight="800"
                                  fill={isTargetHit ? '#FFFFFF' : '#925F00'}
                                >
                                  {config.target}L
                                </text>
                              </g>
                            )}

                            {/* 1L 단위 눈금선 */}
                            {Array.from({ length: jug.cap - 1 }, (_, i) => i + 1).map((liter) => {
                              const tickY = baseY - (liter / jug.cap) * jug.bodyH;
                              const isMajor = liter % 2 === 0 || jug.cap <= 5;
                              return (
                                <line
                                  key={liter}
                                  x1={leftX + 8}
                                  y1={tickY}
                                  x2={leftX + (isMajor ? 22 : 16)}
                                  y2={tickY}
                                  stroke="rgba(30, 41, 59, 0.36)"
                                  strokeWidth={isMajor ? 2 : 1.4}
                                  strokeLinecap="round"
                                />
                              );
                            })}

                            {/* 유리 앞면 반사광 + 입체 외곽선 */}
                            <g filter="url(#jug-soft-shadow)">
                              <path
                                d={`M ${leftX} ${topY} L ${leftX} ${baseY} A ${rx} ${ry} 0 0 0 ${leftX + rx * 2} ${baseY} L ${leftX + rx * 2} ${topY}`}
                                fill="url(#jug-glass-wall)"
                                stroke={isSelected ? '#E76F51' : jug.accent}
                                strokeWidth={isSelected ? 4 : 3}
                                strokeLinejoin="round"
                              />
                              {/* 유리 왼쪽 수직 하이라이트 */}
                              <rect
                                x={leftX + 12}
                                y={topY + 14}
                                width="11"
                                height={Math.max(12, jug.bodyH - 22)}
                                rx="5.5"
                                fill="rgba(255, 255, 255, 0.48)"
                              />
                              <rect
                                x={leftX + 28}
                                y={topY + 18}
                                width="4"
                                height={Math.max(10, jug.bodyH - 34)}
                                rx="2"
                                fill="rgba(255, 255, 255, 0.32)"
                              />
                              {/* 상단 유리 테두리 앞쪽 림 */}
                              <path
                                d={`M ${leftX} ${topY} A ${rx} ${ry} 0 0 0 ${leftX + rx * 2} ${topY}`}
                                fill="none"
                                stroke={isSelected ? '#E76F51' : jug.accent}
                                strokeWidth={isSelected ? 4 : 3}
                              />
                              <path
                                d={`M ${leftX + 10} ${topY + 4} A ${rx - 10} ${ry - 3} 0 0 0 ${leftX + rx * 2 - 10} ${topY + 4}`}
                                fill="none"
                                stroke="rgba(255, 255, 255, 0.72)"
                                strokeWidth="1.8"
                              />
                            </g>

                            {/* 현재 용량 & 안내 라벨 */}
                            <text
                              x={jug.cx}
                              y={baseY + 34}
                              textAnchor="middle"
                              fontSize="17"
                              fontWeight="800"
                              fill="#1E293B"
                            >
                              {jug.label} ({jug.val}L / {jug.cap}L)
                            </text>
                            <text
                              x={jug.cx}
                              y={topY - 22}
                              textAnchor="middle"
                              fontSize="13.5"
                              fontWeight="800"
                              fill={isSelected ? '#C2410C' : '#475569'}
                            >
                              {isSelected
                                ? jug.key === 'a'
                                  ? '선택됨 · 물통 B를 탭해 붓기'
                                  : '선택됨 · 물통 A를 탭해 붓기'
                                : '탭해서 선택'}
                            </text>
                          </g>
                        );
                      })}

                      {/* 중앙 붓기 방향 표시 뱃지 */}
                      <g transform="translate(360, 152)" aria-hidden="true">
                        <circle
                          r="24"
                          fill={selectedJug ? '#FFF5F0' : '#FFFFFF'}
                          stroke={selectedJug ? '#E76F51' : '#D4CEBE'}
                          strokeWidth="2.5"
                        />
                        <text
                          textAnchor="middle"
                          dy="8"
                          fontSize="24"
                          fontWeight="900"
                          fill={selectedJug ? '#E76F51' : '#64748B'}
                        >
                          {selectedJug === 'a' ? '→' : selectedJug === 'b' ? '←' : '⇄'}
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
