import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import defaultItemsRaw from '../../data/nim-stones.json';
import {
  applyNimMove,
  chooseComputerMove,
  generateNimProblem,
  getGroupSize,
  getStoneVisualGroups,
  type NimConfig,
  type NimTier,
  type TurnActor
} from './logic';

const DEFAULT_ITEMS = defaultItemsRaw as unknown as ActivityItem<NimConfig>[];

interface TurnLog {
  turn: number;
  actorLabel: string;
  taken: number;
  remainingAfter: number;
}

export default function NimStonesActivity({ store, childLabel, onExit }: ActivityProps) {
  const [customItems, setCustomItems] = useState<ActivityItem<NimConfig>[]>([]);
  const [generatedItem, setGeneratedItem] = useState<ActivityItem<NimConfig> | null>(null);
  const [activeItemId, setActiveItemId] = useState<string>(() => consumePendingItemId(DEFAULT_ITEMS[1]?.id ?? DEFAULT_ITEMS[0].id));
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);

  // 게임 상태
  const [remaining, setRemaining] = useState<number>(15);
  const [turn, setTurn] = useState<TurnActor>('player');
  const [winner, setWinner] = useState<TurnActor | null>(null);
  const [logs, setLogs] = useState<TurnLog[]>([]);
  const [revealedHint, setRevealedHint] = useState(0);
  const [showGroupHighlight, setShowGroupHighlight] = useState(false);
  const [attempts, setAttempts] = useState(1);
  const [isAiThinking, setIsAiThinking] = useState(false);

  // 패배 시 선택적 회고 입력 (패배 판정 즉시 세션을 먼저 저장하고, 회고 입력 시 updateResult)
  const [reflectionText, setReflectionText] = useState('');
  const lostResultIdRef = useRef<string | null>(null);

  // 출제 모드 (2인 교대 대결)
  const [creatorStones, setCreatorStones] = useState(18);
  const [creatorMaxTake, setCreatorMaxTake] = useState(3);

  const aiTimerRef = useRef<number | null>(null);
  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  useEffect(() => {
    void store.getCustomItems<NimConfig>('nim-stones').then(setCustomItems);
  }, [store]);

  const allItems = useMemo(() => [...DEFAULT_ITEMS, ...customItems], [customItems]);

  const activeItem = useMemo(() => {
    if (generatedItem && activeItemId === generatedItem.id) {
      return generatedItem;
    }
    return allItems.find((item) => item.id === activeItemId) ?? DEFAULT_ITEMS[0];
  }, [allItems, activeItemId, generatedItem]);

  const isGeneratedActive = generatedItem !== null && activeItem.id === generatedItem.id;

  const config = activeItem.config;
  const groupSize = getGroupSize(config.maxTake);
  const isTwoPlayer = config.mode === 'two-player';

  const clearAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  const startNewRound = useCallback(
    (nextConfig: NimConfig, incrementAttempts = false) => {
      clearAiTimer();
      setRemaining(nextConfig.initialStones);
      setTurn(nextConfig.mode === 'two-player' ? 'player1' : nextConfig.firstTurn ?? 'player');
      setWinner(null);
      setLogs([]);
      setIsAiThinking(false);
      setReflectionText('');
      lostResultIdRef.current = null;
      if (incrementAttempts) {
        setAttempts((prev) => prev + 1);
      } else {
        setAttempts(1);
        setRevealedHint(0);
        setShowGroupHighlight(false);
      }
      resetDuration();
    },
    [clearAiTimer, resetDuration]
  );

  useEffect(() => {
    startNewRound(activeItem.config, false);
    return clearAiTimer;
  }, [activeItem, startNewRound, clearAiTimer]);

  const actorName = useCallback(
    (actor: TurnActor): string => {
      switch (actor) {
        case 'player':
          return childLabel;
        case 'computer':
          return '컴퓨터';
        case 'player1':
          return '플레이어 1';
        case 'player2':
          return '플레이어 2';
      }
    },
    [childLabel]
  );

  const recordOutcome = useCallback(
    async (outcomeWinner: TurnActor): Promise<string> => {
      const resultId = createResultId('nim');
      const isPlayerWin = outcomeWinner === 'player';

      await store.saveResult({
        id: resultId,
        child_label: childLabel,
        module_id: 'nim-stones',
        subject: 'math',
        interaction_type: 'puzzle',
        item_id: activeItem.id,
        // 2인 모드는 1인 퍼즐 성공률(is_solved)과 섞이지 않도록 outcome_type: 'explored'로 분리
        outcome_type: isTwoPlayer ? 'explored' : 'solved',
        is_solved: isTwoPlayer ? undefined : isPlayerWin,
        attempts,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: {
          initial_stones: config.initialStones,
          max_take: config.maxTake,
          mode: config.mode,
          winner: outcomeWinner,
          winner_label: actorName(outcomeWinner),
          generated: isGeneratedActive
        },
        finished_at: new Date().toISOString()
      });

      return resultId;
    },
    [
      store,
      childLabel,
      activeItem.id,
      isTwoPlayer,
      attempts,
      getDurationSec,
      revealedHint,
      config,
      actorName,
      isGeneratedActive
    ]
  );

  const executeTake = useCallback(
    (take: number, actor: TurnActor, currentRemaining: number) => {
      const { nextRemaining, isWinningMove } = applyNimMove(
        currentRemaining,
        take,
        config.maxTake
      );
      soundFeedback.playStoneTake();

      setRemaining(nextRemaining);
      setLogs((prev) => [
        {
          turn: prev.length + 1,
          actorLabel: actorName(actor),
          taken: take,
          remainingAfter: nextRemaining
        },
        ...prev
      ]);

      if (isWinningMove) {
        setWinner(actor);
        if (actor === 'player' || isTwoPlayer) {
          soundFeedback.playSuccess();
          void recordOutcome(actor);
        } else {
          // 패배 판정 시점에 세션을 즉시 저장해 이탈 시 기록 누락 방지
          soundFeedback.playGentleNotice();
          void recordOutcome('computer').then((savedId) => {
            lostResultIdRef.current = savedId;
          });
        }
        return;
      }

      if (isTwoPlayer) {
        setTurn(actor === 'player1' ? 'player2' : 'player1');
      } else {
        setTurn(actor === 'player' ? 'computer' : 'player');
      }
    },
    [config.maxTake, isTwoPlayer, recordOutcome, actorName]
  );

  // 컴퓨터 차례 자동 실행
  useEffect(() => {
    if (isTwoPlayer || winner !== null || turn !== 'computer' || remaining <= 0) {
      return;
    }

    setIsAiThinking(true);
    aiTimerRef.current = window.setTimeout(() => {
      const aiMode = config.mode === 'ai-challenge' ? 'ai-challenge' : 'ai-beginner';
      const aiTake = chooseComputerMove(remaining, config.maxTake, aiMode);
      setIsAiThinking(false);
      executeTake(aiTake, 'computer', remaining);
    }, 650);

    return clearAiTimer;
  }, [turn, winner, remaining, isTwoPlayer, config.mode, config.maxTake, executeTake, clearAiTimer]);

  const handleHumanTake = (take: number) => {
    if (winner !== null || isAiThinking) return;
    if (!isTwoPlayer && turn !== 'player') return;
    if (take < 1 || take > Math.min(config.maxTake, remaining)) return;
    executeTake(take, turn, remaining);
  };

  const handleSaveReflectionAndRetry = async () => {
    const trimmed = reflectionText.trim();
    if (trimmed.length > 0 && lostResultIdRef.current) {
      await store.updateResult(lostResultIdRef.current, {
        reflection_text: trimmed,
        outcome_type: 'reflected'
      });
    }
    soundFeedback.playTap();
    startNewRound(config, true);
  };

  const handleSaveCustomGame = async () => {
    const newItem: ActivityItem<NimConfig> = {
      id: `nim-custom-${Date.now()}`,
      module_id: 'nim-stones',
      title: `2인 대결 · 돌 ${creatorStones}개 (최대 ${creatorMaxTake}개)`,
      difficulty: 'custom',
      description: `같은 태블릿에서 번갈아 하는 2인 대결이에요! 한 턴에 1~${creatorMaxTake}개씩 가져가고, 마지막 돌을 가져가면 이겨요.`,
      hints: [
        `한 턴에 최대 ${creatorMaxTake}개까지 가져갈 수 있으니 ${creatorMaxTake + 1}개씩 묶어 생각해 보세요!`,
        `상대에게 ${creatorMaxTake + 1}의 배수를 남기면 유리해요.`,
        `내 턴에 남은 돌을 ${creatorMaxTake + 1}의 배수로 만들고, 이후 상대가 가져간 수와 합이 ${
          creatorMaxTake + 1
        }이 되도록 맞춰 보세요.`
      ],
      config: {
        initialStones: creatorStones,
        maxTake: creatorMaxTake,
        mode: 'two-player'
      },
      is_custom: true
    };

    await store.saveCustomItem(newItem);
    const updated = await store.getCustomItems<NimConfig>('nim-stones');
    setCustomItems(updated);
    soundFeedback.playSuccess();
    setIsCreatorOpen(false);
    setActiveItemId(newItem.id);
  };

  const visualStones = useMemo(
    () => getStoneVisualGroups(remaining, config.maxTake),
    [remaining, config.maxTake]
  );

  // 돌이 최대 30개일 때도 각 돌의 터치 타깃이 최소 48x48px 이상 되도록 1~3행 배치
  const highlightActive = showGroupHighlight || revealedHint >= 1;
  const rowCount = config.initialStones <= 12 ? 1 : config.initialStones <= 20 ? 2 : 3;
  const stonesPerRow = Math.ceil(config.initialStones / rowCount);
  const svgWidth = 760;
  const svgHeight = rowCount === 1 ? 190 : rowCount === 2 ? 260 : 330;
  const paddingX = 52;
  const stepX = stonesPerRow > 1 ? (svgWidth - paddingX * 2) / (stonesPerRow - 1) : 0;
  const stoneRadius = rowCount === 1 ? 23 : 20;
  const hitRadius = Math.max(25, stoneRadius + 5);

  const getStonePos = (index1Based: number) => {
    const idx = index1Based - 1;
    const row = Math.floor(idx / stonesPerRow);
    const col = idx % stonesPerRow;
    const x = paddingX + col * stepX;
    const y =
      rowCount === 1
        ? 100
        : rowCount === 2
        ? row === 0
          ? 84
          : 184
        : 70 + row * 98;
    return { x, y, row };
  };

  // 묶음 하이라이트 박스 계산 (같은 행 안에 있는 그룹 구간별 박스)
  const groupBoxes = useMemo(() => {
    if (!highlightActive || visualStones.length === 0) return [];
    const boxes: {
      key: string;
      x: number;
      y: number;
      w: number;
      h: number;
      isRemainder: boolean;
      count: number;
    }[] = [];

    let i = 0;
    while (i < visualStones.length) {
      const startStone = visualStones[i];
      const startPos = getStonePos(startStone.index);
      let j = i;
      while (
        j + 1 < visualStones.length &&
        visualStones[j + 1].groupIndex === startStone.groupIndex &&
        visualStones[j + 1].isRemainder === startStone.isRemainder &&
        getStonePos(visualStones[j + 1].index).row === startPos.row
      ) {
        j += 1;
      }
      const endPos = getStonePos(visualStones[j].index);
      const pad = stoneRadius + 9;
      boxes.push({
        key: `${startStone.groupIndex}-${startPos.row}-${startStone.isRemainder}`,
        x: startPos.x - pad,
        y: startPos.y - pad,
        w: endPos.x - startPos.x + pad * 2,
        h: pad * 2,
        isRemainder: startStone.isRemainder,
        count: j - i + 1
      });
      i = j + 1;
    }
    return boxes;
  }, [highlightActive, visualStones, stonesPerRow, stepX, stoneRadius, rowCount]);

  const modeBadge =
    config.mode === 'ai-beginner'
      ? '컴퓨터 대결 · 입문'
      : config.mode === 'ai-challenge'
      ? '컴퓨터 대결 · 도전'
      : '2인 교대 대결';

  const bannerClass =
    winner === 'player' || (isTwoPlayer && winner !== null)
      ? 'is-won'
      : winner === 'computer'
      ? 'is-lost'
      : turn === 'computer' || turn === 'player2'
      ? 'is-opponent'
      : '';

  const bannerText = (() => {
    if (winner === 'player') return '축하해요! 마지막 돌을 가져가서 이겼어요!';
    if (winner === 'computer') return '이번엔 컴퓨터가 마지막 돌을 가져갔어요. 다시 도전해 볼까요?';
    if (winner === 'player1') return '플레이어 1이 마지막 돌을 가져가서 승리했어요!';
    if (winner === 'player2') return '플레이어 2가 마지막 돌을 가져가서 승리했어요!';
    if (turn === 'computer') return '컴퓨터가 몇 개 가져갈지 생각하고 있어요...';
    if (turn === 'player1') return '플레이어 1의 차례예요 · 돌을 가져가세요';
    if (turn === 'player2') return '플레이어 2의 차례예요 · 돌을 가져가세요';
    return `${childLabel}의 차례예요 · 1~${Math.min(config.maxTake, remaining)}개 가져가세요`;
  })();

  const canHumanAct = winner === null && !isAiThinking && (isTwoPlayer || turn === 'player');

  return (
    <div className="app-shell">
      <TopBar
        title="바둑돌 님 게임"
        subtitle={activeItem.title}
        showBack
        onBack={onExit}
      />

      <div className="activity-workspace">
        {/* 좌측 67%: 바둑돌 보드 또는 출제 화면 */}
        <main className="board-pane">
          <div className="problem-selector-row" role="tablist" aria-label="단계 선택">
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
              + 2인 대결 만들기
            </button>
          </div>

          {isCreatorOpen ? (
            <section className="creator-panel" aria-label="바둑돌 님 게임 2인 대결 만들기">
              <h2 style={{ margin: 0 }}>2인 교대 대결 만들기</h2>
              <p className="side-desc">
                바둑돌 개수와 한 턴 최대 개수를 정해 같은 태블릿에서 둘이 번갈아 대결해 보세요.
              </p>

              <div className="creator-field">
                <label htmlFor="nim-stones-range">시작 바둑돌 수 (10~30개)</label>
                <div className="creator-range-row">
                  <input
                    id="nim-stones-range"
                    type="range"
                    min={10}
                    max={30}
                    value={creatorStones}
                    onChange={(e) => setCreatorStones(Number(e.target.value))}
                  />
                  <span className="creator-value-pill">{creatorStones}개</span>
                </div>
              </div>

              <div className="creator-field">
                <label>한 턴 최대 가져오기 개수 (2~5개)</label>
                <div className="choice-grid">
                  {[2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`choice-chip touch-target ${
                        creatorMaxTake === num ? 'is-selected' : ''
                      }`}
                      onClick={() => {
                        soundFeedback.playTap();
                        setCreatorMaxTake(num);
                      }}
                    >
                      1~{num}개
                    </button>
                  ))}
                </div>
              </div>

              <div className="pill pill-teal" style={{ alignSelf: 'flex-start' }}>
                규칙: 마지막 돌을 가져가는 사람이 승리 · 핵심 묶음은 {creatorMaxTake + 1}개씩!
              </div>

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
                  onClick={() => void handleSaveCustomGame()}
                >
                  저장하고 2인 대결 시작
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="rule-banner">
                <div className="rule-badges">
                  <span className="pill pill-blue">{DIFFICULTY_LABELS[activeItem.difficulty]}</span>
                  <span className="pill pill-teal">{modeBadge}</span>
                  <span className="pill pill-amber">한 턴 1~{config.maxTake}개</span>
                  <span className="pill pill-blue">마지막 돌을 가져가면 승리</span>
                </div>
                <span className="pill pill-teal">남은 돌 {remaining}개</span>
              </div>

              <div className="board-card">
                <div className="nim-board-stage">
                  <div className={`nim-turn-banner ${bannerClass}`}>
                    <span>{bannerText}</span>
                    {highlightActive && remaining > 0 && (
                      <span className="pill pill-amber" style={{ fontSize: '0.84rem' }}>
                        {groupSize}개 묶음 표시 중
                      </span>
                    )}
                  </div>

                  {/* SVG 바둑돌 보드 (원목 보드판 + 3D 광택 바둑돌) */}
                  <div className="nim-svg-area">
                    <svg
                      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                      width="100%"
                      height="100%"
                      style={{ maxHeight: 340 }}
                      aria-label={`남은 바둑돌 ${remaining}개`}
                    >
                      <defs>
                        {/* 일반 바둑돌 (입체 흑돌 광택) */}
                        <radialGradient id="stoneGrad" cx="32%" cy="28%" r="72%">
                          <stop offset="0%" stopColor="#64748B" />
                          <stop offset="35%" stopColor="#283548" />
                          <stop offset="78%" stopColor="#141E2E" />
                          <stop offset="100%" stopColor="#090E17" />
                        </radialGradient>

                        {/* 바로 가져갈 수 있는 바둑돌 (깊은 블루 슬레이트 광택) */}
                        <radialGradient id="stoneClickableGrad" cx="32%" cy="28%" r="72%">
                          <stop offset="0%" stopColor="#72B4DA" />
                          <stop offset="38%" stopColor="#2A6F97" />
                          <stop offset="80%" stopColor="#184763" />
                          <stop offset="100%" stopColor="#0E2C3E" />
                        </radialGradient>

                        {/* 돌을 가져간 빈 자리 (원목 오목 홈) */}
                        <radialGradient id="stoneDivotGrad" cx="55%" cy="55%" r="60%">
                          <stop offset="0%" stopColor="#CBB58A" stopOpacity="0.65" />
                          <stop offset="75%" stopColor="#DECAA3" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#F5EAD2" stopOpacity="0.4" />
                        </radialGradient>
                      </defs>

                      {/* 원목 보드판 가로 눈금선 */}
                      {Array.from({ length: rowCount }, (_, r) => {
                        const rowY =
                          rowCount === 1 ? 100 : rowCount === 2 ? (r === 0 ? 84 : 184) : 70 + r * 98;
                        return (
                          <line
                            key={`track-${r}`}
                            x1={paddingX - 18}
                            y1={rowY}
                            x2={svgWidth - paddingX + 18}
                            y2={rowY}
                            stroke="rgba(120, 86, 40, 0.2)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                        );
                      })}

                      {/* (maxTake + 1)개 묶음 시각적 하이라이트 */}
                      {groupBoxes.map((box) => (
                        <g key={box.key}>
                          <rect
                            x={box.x}
                            y={box.y}
                            width={box.w}
                            height={box.h}
                            rx={18}
                            fill={
                              box.isRemainder
                                ? 'rgba(231, 111, 81, 0.14)'
                                : 'rgba(42, 157, 143, 0.13)'
                            }
                            stroke={box.isRemainder ? '#E76F51' : '#2A9D8F'}
                            strokeWidth="2.5"
                            strokeDasharray={box.isRemainder ? '6 4' : 'none'}
                          />
                          <text
                            x={box.x + box.w / 2}
                            y={box.y - 6}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="800"
                            fill={box.isRemainder ? '#B44226' : '#207D72'}
                          >
                            {box.isRemainder ? `나머지 ${box.count}개` : `${groupSize}개 묶음`}
                          </text>
                        </g>
                      ))}

                      {/* 바둑돌 렌더링 (투명 48px+ 터치 히트 서클 포함) */}
                      {Array.from({ length: config.initialStones }, (_, idx) => {
                        const stoneIndex = idx + 1;
                        const isPresent = stoneIndex <= remaining;
                        const pos = getStonePos(stoneIndex);
                        const stonesFromRight = remaining - stoneIndex + 1;
                        const isDirectlyClickable =
                          canHumanAct &&
                          isPresent &&
                          stonesFromRight >= 1 &&
                          stonesFromRight <= config.maxTake;

                        return (
                          <g
                            key={stoneIndex}
                            transform={`translate(${pos.x}, ${pos.y})`}
                            style={{
                              cursor: isDirectlyClickable ? 'pointer' : 'default',
                              transition: 'opacity 0.25s ease, transform 0.2s ease'
                            }}
                            onClick={() => {
                              if (isDirectlyClickable) {
                                handleHumanTake(stonesFromRight);
                              }
                            }}
                          >
                            {/* 48x48px 이상 터치 영역 확보용 투명 원 */}
                            <circle r={hitRadius} fill="transparent" />

                            {isPresent ? (
                              <>
                                {/* 가져갈 수 있는 돌 강조 링 */}
                                {isDirectlyClickable && (
                                  <circle
                                    r={stoneRadius + 4.5}
                                    fill="none"
                                    stroke="rgba(42, 111, 151, 0.42)"
                                    strokeWidth="2.5"
                                    strokeDasharray="4 3"
                                  />
                                )}
                                {/* 바닥 입체 그림자 */}
                                <ellipse
                                  cx="3"
                                  cy="5.5"
                                  rx={stoneRadius}
                                  ry={stoneRadius * 0.86}
                                  fill="rgba(42, 28, 10, 0.32)"
                                />
                                {/* 3D 바둑돌 몸체 */}
                                <circle
                                  r={stoneRadius}
                                  fill={isDirectlyClickable ? 'url(#stoneClickableGrad)' : 'url(#stoneGrad)'}
                                  stroke={isDirectlyClickable ? '#A7D8F5' : '#334155'}
                                  strokeWidth={isDirectlyClickable ? 2 : 1.2}
                                />
                                {/* 좌상단 유리질 반사광 */}
                                <ellipse
                                  cx={-stoneRadius * 0.32}
                                  cy={-stoneRadius * 0.34}
                                  rx={stoneRadius * 0.34}
                                  ry={stoneRadius * 0.18}
                                  transform={`rotate(-28 ${-stoneRadius * 0.32} ${-stoneRadius * 0.34})`}
                                  fill="rgba(255, 255, 255, 0.34)"
                                />
                                {/* 하단 반사 림 */}
                                <path
                                  d={`M ${-stoneRadius * 0.52} ${stoneRadius * 0.62} Q 0 ${stoneRadius * 0.88} ${stoneRadius * 0.52} ${stoneRadius * 0.62}`}
                                  fill="none"
                                  stroke="rgba(255, 255, 255, 0.22)"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                />
                                <text
                                  textAnchor="middle"
                                  dy="5"
                                  fontSize={stoneRadius > 20 ? '13.5' : '12'}
                                  fontWeight="900"
                                  fill="#F8FAFC"
                                >
                                  {stoneIndex}
                                </text>
                              </>
                            ) : (
                              /* 가져간 돌의 오목한 나무 홈 */
                              <circle
                                r={stoneRadius * 0.72}
                                fill="url(#stoneDivotGrad)"
                                stroke="rgba(138, 104, 54, 0.22)"
                                strokeWidth="1.5"
                              />
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* 하단 가져오기 버튼 또는 결과 액션 */}
                  {winner === null ? (
                    <div className="nim-controls">
                      {Array.from({ length: config.maxTake }, (_, i) => i + 1).map((take) => {
                        const disabled = !canHumanAct || take > remaining;
                        return (
                          <button
                            key={take}
                            type="button"
                            className="nim-take-btn touch-target"
                            disabled={disabled}
                            onClick={() => handleHumanTake(take)}
                          >
                            {take}개 가져오기
                          </button>
                        );
                      })}
                    </div>
                  ) : winner === 'computer' ? (
                    <div
                      className="side-card"
                      style={{ background: '#FEF6E4', borderColor: '#F2DCA6' }}
                    >
                      <h3>왜 졌을까? (선택해서 적어봐도 돼요)</h3>
                      <textarea
                        className="reflection-input"
                        placeholder="예: 4의 배수를 먼저 못 남겼어요 / 다음엔 첫 턴에 3개를 가져가 볼래요"
                        value={reflectionText}
                        onChange={(e) => setReflectionText(e.target.value)}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                        <button
                          type="button"
                          className="btn-primary touch-target"
                          onClick={() => void handleSaveReflectionAndRetry()}
                        >
                          {reflectionText.trim() ? '생각 남기고 다시 해보기' : '다시 해보기'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="nim-controls">
                      <button
                        type="button"
                        className="btn-secondary touch-target"
                        onClick={() => {
                          soundFeedback.playTap();
                          startNewRound(config, true);
                        }}
                      >
                        한 판 더 하기
                      </button>
                      <button
                        type="button"
                        className="btn-teal touch-target"
                        onClick={() => {
                          soundFeedback.playTap();
                          const idx = allItems.findIndex((i) => i.id === activeItem.id);
                          const next = allItems[(idx + 1) % allItems.length];
                          setActiveItemId(next.id);
                        }}
                      >
                        다음 단계로 가기
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </main>

        {/* 우측 33%: 진행 현황, 묶음 하이라이트 토글, 3단계 힌트 */}
        <aside className="side-pane">
          <section className="side-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>게임 안내</h3>
              <button
                type="button"
                className="btn-secondary touch-target"
                style={{ padding: '0 14px', fontSize: '0.9rem' }}
                onClick={() => {
                  soundFeedback.playTap();
                  startNewRound(config, true);
                }}
              >
                다시 시작
              </button>
            </div>
            <p className="side-desc">{activeItem.description}</p>
            <button
              type="button"
              className="btn-outline touch-target"
              style={{
                borderColor: highlightActive ? '#2A9D8F' : undefined,
                background: highlightActive ? '#E7F6F3' : undefined,
                color: highlightActive ? '#207D72' : undefined
              }}
              onClick={() => {
                soundFeedback.playTap();
                setShowGroupHighlight((prev) => !prev);
              }}
            >
              {highlightActive
                ? `${groupSize}개 묶음 하이라이트 켜짐`
                : `${groupSize}개 묶음 눈으로 보기`}
            </button>
            <div className="gen-row">
              <span className="gen-label">새 판 뽑기</span>
              <div className="gen-btns">
                {(['beginner', 'standard', 'challenge'] as const).map((tier: NimTier) => (
                  <button
                    key={tier}
                    type="button"
                    className="btn-outline touch-target gen-btn"
                    onClick={() => {
                      soundFeedback.playTap();
                      const gen = generateNimProblem(tier, config.initialStones);
                      const nextItem: ActivityItem<NimConfig> = {
                        ...gen,
                        module_id: 'nim-stones'
                      };
                      setIsCreatorOpen(false);
                      setGeneratedItem(nextItem);
                      setActiveItemId(nextItem.id);
                    }}
                  >
                    {tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전'}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="side-card">
            <h3>진행 기록</h3>
            {logs.length === 0 ? (
              <p className="hint-empty">돌을 가져가면 이곳에 차례대로 기록돼요.</p>
            ) : (
              <div className="history-list">
                {logs.map((item) => (
                  <div key={item.turn} className="history-row">
                    <span>
                      <strong>{item.actorLabel}</strong> · {item.taken}개 가져감 →{' '}
                      <strong>{item.remainingAfter}개 남음</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <HintPanel
            hints={activeItem.hints}
            revealedLevel={revealedHint}
            onRevealNext={() => {
              setRevealedHint((prev) => {
                const next = Math.min(3, prev + 1);
                if (next >= 1) setShowGroupHighlight(true);
                return next;
              });
            }}
          />
        </aside>
      </div>
    </div>
  );
}
