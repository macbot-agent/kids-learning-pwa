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
import defaultItemsRaw from '../../data/balance-scale.json';
import {
  buildCustomBalanceHints,
  canSubmitBalanceGuess,
  checkBalanceGuess,
  describeOutcome,
  generateBalanceProblem,
  getMinWeighings,
  MAX_WRONG_BALANCE_GUESSES,
  validateWeighingSelection,
  weighCoins,
  type ActualDirection,
  type BalanceScaleConfig,
  type BalanceTier,
  type ScaleOutcome,
  type WeighingRecord,
  type WeightMode
} from './logic';

const DEFAULT_ITEMS = defaultItemsRaw as unknown as ActivityItem<BalanceScaleConfig>[];

type Zone = 'tray' | 'left' | 'right';

interface DragState {
  coin: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
}

export default function BalanceScaleActivity({ store, childLabel, onExit }: ActivityProps) {
  const [customItems, setCustomItems] = useState<ActivityItem<BalanceScaleConfig>[]>([]);
  const [generatedItem, setGeneratedItem] = useState<ActivityItem<BalanceScaleConfig> | null>(null);
  const [activeItemId, setActiveItemId] = useState<string>(() => consumePendingItemId(DEFAULT_ITEMS[1]?.id ?? DEFAULT_ITEMS[0].id));
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);

  // 게임 진행 상태
  const [leftPan, setLeftPan] = useState<number[]>([]);
  const [rightPan, setRightPan] = useState<number[]>([]);
  const [selectedCoin, setSelectedCoin] = useState<number | null>(null);
  const [lastOutcome, setLastOutcome] = useState<ScaleOutcome>('balanced');
  const [hasWeighedCurrent, setHasWeighedCurrent] = useState(false);
  const [history, setHistory] = useState<WeighingRecord[]>([]);
  const [revealedHint, setRevealedHint] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    '동전을 드래그하거나 탭해서 양쪽 접시에 같은 개수씩 올린 뒤 측정을 눌러보세요.'
  );

  // 정답 맞히기 모달 상태 (방향 모름 모드에서는 기본 미선택 상태)
  const [guessModalOpen, setGuessModalOpen] = useState(false);
  const [guessedCoin, setGuessedCoin] = useState<number | null>(null);
  const [guessedDirection, setGuessedDirection] = useState<ActualDirection | null>(null);
  const [solvedState, setSolvedState] = useState<{
    solved: boolean;
    message: string;
  } | null>(null);

  // 출제 모드 상태
  const [creatorCoinCount, setCreatorCoinCount] = useState(8);
  const [creatorFakeIndex, setCreatorFakeIndex] = useState(3);
  const [creatorWeightMode, setCreatorWeightMode] = useState<WeightMode>('lighter');
  const [creatorActualDir, setCreatorActualDir] = useState<ActualDirection>('lighter');

  // 드래그 앤 드롭 상태 (PointerEvent 기반)
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoverZone, setHoverZone] = useState<Zone | null>(null);
  const leftZoneRef = useRef<HTMLDivElement | null>(null);
  const rightZoneRef = useRef<HTMLDivElement | null>(null);
  const trayZoneRef = useRef<HTMLDivElement | null>(null);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  useEffect(() => {
    void store.getCustomItems<BalanceScaleConfig>('balance-scale').then(setCustomItems);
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
  const minWeighings = getMinWeighings(config.coinCount, config.weightMode);
  const guessEligibility = canSubmitBalanceGuess(history.length, wrongAttempts);

  const resetBoard = useCallback(() => {
    setLeftPan([]);
    setRightPan([]);
    setSelectedCoin(null);
    setLastOutcome('balanced');
    setHasWeighedCurrent(false);
    setHistory([]);
    setRevealedHint(0);
    setAttempts(0);
    setWrongAttempts(0);
    setGuessModalOpen(false);
    setGuessedCoin(null);
    setGuessedDirection(null);
    setSolvedState(null);
    setStatusMessage('동전을 드래그하거나 탭해서 양쪽 접시에 같은 개수씩 올린 뒤 측정을 눌러보세요.');
    resetDuration();
  }, [resetDuration]);

  const handleSelectItem = (itemId: string) => {
    soundFeedback.playTap();
    setIsCreatorOpen(false);
    setGeneratedItem(null);
    setActiveItemId(itemId);
    resetBoard();
  };

  const handleGenerateProblem = (tier: BalanceTier) => {
    soundFeedback.playTap();
    const gen = generateBalanceProblem(tier, config.fakeIndex);
    const nextItem: ActivityItem<BalanceScaleConfig> = {
      ...gen,
      module_id: 'balance-scale'
    };
    setIsCreatorOpen(false);
    setGeneratedItem(nextItem);
    setActiveItemId(nextItem.id);
    resetBoard();
  };

  const allCoins = useMemo(
    () => Array.from({ length: config.coinCount }, (_, i) => i + 1),
    [config.coinCount]
  );

  const trayCoins = useMemo(
    () => allCoins.filter((c) => !leftPan.includes(c) && !rightPan.includes(c)),
    [allCoins, leftPan, rightPan]
  );

  const moveCoinToZone = useCallback((coin: number, zone: Zone) => {
    setLeftPan((prev) => {
      const filtered = prev.filter((c) => c !== coin);
      return zone === 'left' ? [...filtered, coin].sort((a, b) => a - b) : filtered;
    });
    setRightPan((prev) => {
      const filtered = prev.filter((c) => c !== coin);
      return zone === 'right' ? [...filtered, coin].sort((a, b) => a - b) : filtered;
    });
    setHasWeighedCurrent(false);
    setLastOutcome('balanced');
    setSelectedCoin(null);
    soundFeedback.playPlace();
  }, []);

  const detectZone = useCallback((x: number, y: number): Zone | null => {
    const isInside = (el: HTMLElement | null) => {
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    };
    if (isInside(leftZoneRef.current)) return 'left';
    if (isInside(rightZoneRef.current)) return 'right';
    if (isInside(trayZoneRef.current)) return 'tray';
    return null;
  }, []);

  const handleCoinPointerDown = (coin: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      coin,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      isDragging: false
    });
  };

  const handleCoinPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const movedEnough = dragState.isDragging || Math.hypot(dx, dy) > 8;

    setDragState((prev) =>
      prev
        ? {
            ...prev,
            currentX: e.clientX,
            currentY: e.clientY,
            isDragging: movedEnough
          }
        : null
    );
    if (movedEnough) {
      setHoverZone(detectZone(e.clientX, e.clientY));
    }
  };

  const handleCoinPointerUp = (
    coin: number,
    currentZone: Zone,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.stopPropagation();
    if (!dragState) return;
    const wasDragging = dragState.isDragging;
    const dropZone = detectZone(e.clientX, e.clientY);
    setDragState(null);
    setHoverZone(null);

    if (wasDragging) {
      if (dropZone && dropZone !== currentZone) {
        moveCoinToZone(coin, dropZone);
      }
      return;
    }

    // 탭 동작: 접시 위 동전을 탭하면 트레이로 복귀, 트레이 동전은 선택 토글
    if (currentZone !== 'tray') {
      moveCoinToZone(coin, 'tray');
    } else {
      soundFeedback.playTap();
      setSelectedCoin((prev) => (prev === coin ? null : coin));
    }
  };

  const handleZoneTap = (zone: Zone, e: React.MouseEvent<HTMLDivElement>) => {
    // 동전 탭에서 버블링된 click 이벤트는 무시해 선택 해제를 방지
    if ((e.target as HTMLElement).closest('.coin-chip')) {
      return;
    }
    if (selectedCoin !== null) {
      moveCoinToZone(selectedCoin, zone);
    }
  };

  const handleClearPans = () => {
    soundFeedback.playTap();
    setLeftPan([]);
    setRightPan([]);
    setLastOutcome('balanced');
    setHasWeighedCurrent(false);
    setSelectedCoin(null);
  };

  const handleWeigh = () => {
    const validation = validateWeighingSelection(leftPan, rightPan, config.coinCount, {
      requireEqualCount: true
    });
    if (!validation.valid) {
      soundFeedback.playGentleNotice();
      setStatusMessage(validation.reason ?? '양쪽 접시에 동전을 같은 개수씩 올려주세요.');
      return;
    }

    const outcome = weighCoins(leftPan, rightPan, config);
    setLastOutcome(outcome);
    setHasWeighedCurrent(true);
    const nextStep = history.length + 1;
    setHistory((prev) => [
      ...prev,
      { step: nextStep, left: [...leftPan], right: [...rightPan], outcome }
    ]);
    soundFeedback.playWeigh(outcome === 'balanced');
    setStatusMessage(`${nextStep}번째 측정 결과: ${describeOutcome(outcome)}`);
  };

  const handleOpenGuessModal = () => {
    if (!guessEligibility.allowed) {
      soundFeedback.playGentleNotice();
      setStatusMessage(guessEligibility.reason ?? '먼저 저울로 한 번 이상 재어보세요.');
      return;
    }
    soundFeedback.playTap();
    setGuessedCoin(null);
    setGuessedDirection(null);
    setGuessModalOpen(true);
  };

  const handleSubmitGuess = async () => {
    if (guessedCoin === null) return;
    if (config.weightMode === 'unknown' && guessedDirection === null) return;
    if (!guessEligibility.allowed) return;

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const check = checkBalanceGuess(
      guessedCoin,
      config,
      config.weightMode === 'unknown' ? (guessedDirection ?? undefined) : undefined
    );

    if (check.isCorrect) {
      soundFeedback.playSuccess();
      setGuessModalOpen(false);
      const efficiencyMsg =
        history.length >= 1 && history.length <= minWeighings
          ? `목표 횟수(${minWeighings}번) 안에 완벽하게 찾아냈어요!`
          : `총 ${history.length}번 측정해서 가짜 동전 ${config.fakeIndex}번을 찾아냈어요!`;
      setSolvedState({
        solved: true,
        message: efficiencyMsg
      });

      await store.saveResult({
        id: createResultId('bs'),
        child_label: childLabel,
        module_id: 'balance-scale',
        subject: 'math',
        interaction_type: 'puzzle',
        item_id: activeItem.id,
        outcome_type: 'solved',
        is_solved: true,
        attempts: nextAttempts,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: {
          coin_count: config.coinCount,
          weight_mode: config.weightMode,
          weighing_count: history.length,
          min_weighings: minWeighings,
          generated: isGeneratedActive
        },
        finished_at: new Date().toISOString()
      });
    } else {
      const nextWrong = wrongAttempts + 1;
      setWrongAttempts(nextWrong);
      soundFeedback.playGentleNotice();
      const remainingChances = MAX_WRONG_BALANCE_GUESSES - nextWrong;
      const feedback =
        remainingChances <= 0
          ? `${MAX_WRONG_BALANCE_GUESSES}번 추측했지만 아직 못 찾았어요. 오른쪽 힌트를 보거나 처음부터 다시 추리해 볼까요?`
          : config.weightMode === 'unknown' && check.coinCorrect && !check.directionCorrect
          ? `동전 번호는 맞았어요! 가벼운지 무거운지만 다시 생각해 볼까요? (남은 기회 ${remainingChances}번)`
          : `아직 정답이 아니에요. 측정 기록을 다시 보거나 저울을 한 번 더 써볼까요? (남은 기회 ${remainingChances}번)`;
      setStatusMessage(feedback);
      setGuessModalOpen(false);
    }
  };

  const handleSaveCustomProblem = async () => {
    const safeFake = Math.min(creatorFakeIndex, creatorCoinCount);
    const minW = getMinWeighings(creatorCoinCount, creatorWeightMode);
    const modeLabel =
      creatorWeightMode === 'lighter'
        ? '가벼움'
        : creatorWeightMode === 'heavier'
        ? '무거움'
        : '방향 모름';

    const newItem: ActivityItem<BalanceScaleConfig> = {
      id: `bs-custom-${Date.now()}`,
      module_id: 'balance-scale',
      title: `출제 · ${creatorCoinCount}개 (${modeLabel})`,
      difficulty: 'custom',
      description: `직접 만든 문제예요! 동전 ${creatorCoinCount}개 중 가짜 동전 1개를 찾아보세요.${
        creatorWeightMode === 'unknown'
          ? ` 가벼운지 무거운지 모르니 ${minW}번 안에 찾아보세요.`
          : ''
      }`,
      hints: buildCustomBalanceHints(creatorCoinCount, creatorWeightMode),
      config: {
        coinCount: creatorCoinCount,
        fakeIndex: safeFake,
        weightMode: creatorWeightMode,
        actualDirection: creatorWeightMode === 'unknown' ? creatorActualDir : undefined
      },
      is_custom: true
    };

    await store.saveCustomItem(newItem);
    const updated = await store.getCustomItems<BalanceScaleConfig>('balance-scale');
    setCustomItems(updated);
    soundFeedback.playSuccess();
    setIsCreatorOpen(false);
    setActiveItemId(newItem.id);
    resetBoard();
  };

  const tiltAngle = !hasWeighedCurrent
    ? 0
    : lastOutcome === 'left-heavier'
    ? -11
    : lastOutcome === 'right-heavier'
    ? 11
    : 0;

  const weightRuleText =
    config.weightMode === 'lighter'
      ? '조건: 가짜 동전은 더 가벼워요'
      : config.weightMode === 'heavier'
      ? '조건: 가짜 동전은 더 무거워요'
      : `가벼운지 무거운지 몰라요 · ${minWeighings}번 안에 찾아보세요`;

  const canConfirmGuess =
    guessedCoin !== null && (config.weightMode !== 'unknown' || guessedDirection !== null);

  return (
    <div className="app-shell">
      <TopBar
        title="양팔저울 추리"
        subtitle={activeItem.title}
        showBack
        onBack={onExit}
      />

      <div className="activity-workspace">
        {/* 좌측 67%: 조작 보드 또는 출제 화면 */}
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
            <section className="creator-panel" aria-label="양팔저울 문제 만들기">
              <h2 style={{ margin: 0 }}>친구에게 낼 양팔저울 문제 만들기</h2>
              <p className="side-desc">
                동전 개수와 가짜 동전 조건을 정해 저장하면 바로 풀거나 가족에게 문제를 낼 수 있어요.
              </p>

              <div className="creator-field">
                <label htmlFor="coin-count-range">동전 개수 (6~12개)</label>
                <div className="creator-range-row">
                  <input
                    id="coin-count-range"
                    type="range"
                    min={6}
                    max={12}
                    value={creatorCoinCount}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setCreatorCoinCount(next);
                      if (creatorFakeIndex > next) setCreatorFakeIndex(next);
                    }}
                  />
                  <span className="creator-value-pill">{creatorCoinCount}개</span>
                </div>
              </div>

              <div className="creator-field">
                <label>가짜 동전 번호 선택</label>
                <div className="choice-grid">
                  {Array.from({ length: creatorCoinCount }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`choice-chip touch-target ${
                        creatorFakeIndex === num ? 'is-selected' : ''
                      }`}
                      onClick={() => {
                        soundFeedback.playTap();
                        setCreatorFakeIndex(num);
                      }}
                    >
                      {num}번
                    </button>
                  ))}
                </div>
              </div>

              <div className="creator-field">
                <label>무게 조건</label>
                <div className="choice-grid">
                  {(
                    [
                      ['lighter', '더 가벼워요'],
                      ['heavier', '더 무거워요'],
                      ['unknown', '가벼운지 무거운지 몰라요 (도전)']
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`choice-chip touch-target ${
                        creatorWeightMode === mode ? 'is-selected' : ''
                      }`}
                      onClick={() => {
                        soundFeedback.playTap();
                        setCreatorWeightMode(mode);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {creatorWeightMode === 'unknown' && (
                  <div className="pill pill-coral" style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                    가벼운지 무거운지 모를 때는 {creatorCoinCount}개 기준{' '}
                    {getMinWeighings(creatorCoinCount, 'unknown')}번 측정이 필요해요.
                  </div>
                )}
              </div>

              {creatorWeightMode === 'unknown' && (
                <div className="creator-field">
                  <label>실제 가짜 동전의 무게 (숨김 설정)</label>
                  <div className="choice-grid">
                    <button
                      type="button"
                      className={`choice-chip touch-target ${
                        creatorActualDir === 'lighter' ? 'is-selected' : ''
                      }`}
                      onClick={() => setCreatorActualDir('lighter')}
                    >
                      실제로는 더 가벼움
                    </button>
                    <button
                      type="button"
                      className={`choice-chip touch-target ${
                        creatorActualDir === 'heavier' ? 'is-selected' : ''
                      }`}
                      onClick={() => setCreatorActualDir('heavier')}
                    >
                      실제로는 더 무거움
                    </button>
                  </div>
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
                  onClick={() => void handleSaveCustomProblem()}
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
                  <span className="pill pill-teal">동전 {config.coinCount}개</span>
                  <span
                    className={`pill ${
                      config.weightMode === 'unknown' ? 'pill-coral' : 'pill-amber'
                    }`}
                  >
                    {weightRuleText}
                  </span>
                </div>
                <span className="pill pill-blue">
                  측정 {history.length}회 · 목표 {minWeighings}회
                </span>
              </div>

              <div className="board-card">
                <div className="scale-stage">
                  {/* SVG 양팔저울 (입체 3D 질감 + 중력 연동 수평 접시) */}
                  <div className="scale-svg-wrap">
                    <svg className="scale-svg" viewBox="0 0 800 300" aria-label="양팔저울">
                      <defs>
                        {/* 바닥 부드러운 그림자 */}
                        <radialGradient id="scale-floor-shadow" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#1E293B" stopOpacity="0.24" />
                          <stop offset="65%" stopColor="#1E293B" stopOpacity="0.09" />
                          <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
                        </radialGradient>

                        {/* 받침대 & 기둥 금속 질감 */}
                        <linearGradient id="scale-base-top" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#4F95BC" />
                          <stop offset="48%" stopColor="#2A6F97" />
                          <stop offset="100%" stopColor="#1B4D6B" />
                        </linearGradient>
                        <linearGradient id="scale-pillar-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#1B4D6B" />
                          <stop offset="28%" stopColor="#5CA2C6" />
                          <stop offset="55%" stopColor="#2E77A0" />
                          <stop offset="85%" stopColor="#1D5373" />
                          <stop offset="100%" stopColor="#13384E" />
                        </linearGradient>

                        {/* 황동(브라스) 장식 질감 */}
                        <linearGradient id="scale-brass-h" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#9A6814" />
                          <stop offset="30%" stopColor="#F6D57A" />
                          <stop offset="60%" stopColor="#D99F2B" />
                          <stop offset="100%" stopColor="#8A5A0C" />
                        </linearGradient>
                        <radialGradient id="scale-pivot-grad" cx="35%" cy="30%" r="70%">
                          <stop offset="0%" stopColor="#FFF0B8" />
                          <stop offset="45%" stopColor="#F4B254" />
                          <stop offset="82%" stopColor="#C97C1C" />
                          <stop offset="100%" stopColor="#8C4E08" />
                        </radialGradient>

                        {/* 저울대 다크 슬레이트 메탈 */}
                        <linearGradient id="scale-beam-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#475569" />
                          <stop offset="35%" stopColor="#1E293B" />
                          <stop offset="100%" stopColor="#0F172A" />
                        </linearGradient>

                        {/* 왼쪽 골드 접시 입체 그라데이션 */}
                        <linearGradient id="pan-gold-inner" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#9E6E10" />
                          <stop offset="100%" stopColor="#D9A334" />
                        </linearGradient>
                        <linearGradient id="pan-gold-body" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#FCE08B" />
                          <stop offset="38%" stopColor="#E9B949" />
                          <stop offset="78%" stopColor="#C88D1B" />
                          <stop offset="100%" stopColor="#94620B" />
                        </linearGradient>

                        {/* 오른쪽 틸 접시 입체 그라데이션 */}
                        <linearGradient id="pan-teal-inner" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#12554D" />
                          <stop offset="100%" stopColor="#268A7E" />
                        </linearGradient>
                        <linearGradient id="pan-teal-body" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#6CD4C6" />
                          <stop offset="38%" stopColor="#2A9D8F" />
                          <stop offset="78%" stopColor="#1E766B" />
                          <stop offset="100%" stopColor="#124F47" />
                        </linearGradient>

                        {/* SVG 동전 3D 금화 그라데이션 */}
                        <radialGradient id="svg-coin-face" cx="35%" cy="30%" r="70%">
                          <stop offset="0%" stopColor="#FFF4BD" />
                          <stop offset="52%" stopColor="#F5C953" />
                          <stop offset="100%" stopColor="#C88B14" />
                        </radialGradient>

                        {/* 눈금판 배경 */}
                        <linearGradient id="scale-dial-bg" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#FFFDF7" />
                          <stop offset="100%" stopColor="#EDE5D2" />
                        </linearGradient>

                        {/* 부드러운 입체 드롭 섀도 */}
                        <filter id="scale-soft-shadow" x="-15%" y="-15%" width="130%" height="140%">
                          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#1E293B" floodOpacity="0.18" />
                        </filter>
                      </defs>

                      {/* 바닥 그림자 */}
                      <ellipse cx="400" cy="285" rx="225" ry="12" fill="url(#scale-floor-shadow)" />

                      {/* 상단 균형 눈금판 (아치형 다이얼) */}
                      <g aria-hidden="true">
                        <path
                          d="M352 60 A56 56 0 0 1 448 60 L438 74 A40 40 0 0 0 362 74 Z"
                          fill="url(#scale-dial-bg)"
                          stroke="#C8A96A"
                          strokeWidth="2.5"
                        />
                        {/* 눈금선 (-11, -5.5, 0, +5.5, +11) */}
                        <line x1="364" y1="54" x2="371" y2="62" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
                        <line x1="381" y1="44" x2="385" y2="53" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
                        <line
                          x1="400"
                          y1="38"
                          x2="400"
                          y2="52"
                          stroke={hasWeighedCurrent && lastOutcome === 'balanced' ? '#2A9D8F' : '#B58214'}
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />
                        <line x1="419" y1="44" x2="415" y2="53" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
                        <line x1="436" y1="54" x2="429" y2="62" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
                      </g>

                      {/* 2단 입체 받침대 + 원통 기둥 */}
                      <g filter="url(#scale-soft-shadow)">
                        {/* 하단 넓은 받침판 */}
                        <rect x="296" y="262" width="208" height="22" rx="11" fill="url(#scale-base-top)" />
                        <path
                          d="M308 265 H492"
                          stroke="rgba(255,255,255,0.35)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        {/* 상단 2단 받침대 */}
                        <rect x="334" y="246" width="132" height="19" rx="9" fill="url(#scale-base-top)" />
                        <path
                          d="M344 249 H456"
                          stroke="rgba(255,255,255,0.38)"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        {/* 기둥 하단 황동 링 */}
                        <rect x="377" y="236" width="46" height="12" rx="6" fill="url(#scale-brass-h)" />
                        {/* 중앙 원통형 기둥 */}
                        <rect x="385" y="100" width="30" height="140" rx="8" fill="url(#scale-pillar-grad)" />
                        <rect x="392" y="108" width="5" height="126" rx="2.5" fill="rgba(255,255,255,0.28)" />
                        {/* 기둥 상단 황동 칼라 */}
                        <rect x="380" y="108" width="40" height="10" rx="5" fill="url(#scale-brass-h)" />
                      </g>

                      {/* 회전하는 저울대 + 지침 바늘 + 양쪽 중력 연동 접시 */}
                      <g
                        className="scale-beam-group"
                        style={{ transform: `rotate(${tiltAngle}deg)` }}
                      >
                        {/* 상단 균형 지침 바늘 (무거운 쪽으로 기울어짐) */}
                        <path
                          d="M396 90 L400 42 L404 90 Z"
                          fill={
                            hasWeighedCurrent && lastOutcome === 'balanced'
                              ? '#2A9D8F'
                              : hasWeighedCurrent
                              ? '#E76F51'
                              : '#D99F2B'
                          }
                          stroke="#7C4D0C"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />

                        {/* 테이퍼형 입체 금속 저울대 */}
                        <g filter="url(#scale-soft-shadow)">
                          <path
                            d="M150 92 L386 85 L414 85 L650 92 L650 102 L414 107 L386 107 L150 102 Z"
                            fill="url(#scale-beam-grad)"
                          />
                          {/* 상단 금속 하이라이트 엣지 */}
                          <path
                            d="M156 93.5 L386 87.5 L414 87.5 L644 93.5"
                            fill="none"
                            stroke="rgba(255,255,255,0.28)"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          {/* 양끝 황동 엔드캡 & 장식 리벳 */}
                          <rect x="144" y="89" width="14" height="16" rx="5" fill="url(#scale-brass-h)" />
                          <rect x="642" y="89" width="14" height="16" rx="5" fill="url(#scale-brass-h)" />
                          <circle cx="352" cy="96" r="3" fill="#F6D57A" />
                          <circle cx="448" cy="96" r="3" fill="#F6D57A" />
                          {/* 접시 걸이 고리 */}
                          <circle cx="185" cy="103" r="6" fill="none" stroke="url(#scale-brass-h)" strokeWidth="3.5" />
                          <circle cx="615" cy="103" r="6" fill="none" stroke="url(#scale-brass-h)" strokeWidth="3.5" />
                        </g>

                        {/* 왼쪽 접시 어셈블리 (역회전으로 중력 방향 수평 유지) */}
                        <g
                          className="scale-pan-hang"
                          style={{
                            transform: `rotate(${-tiltAngle}deg)`,
                            transformOrigin: '185px 103px'
                          }}
                        >
                          {/* 뒤쪽 지지대 (입체 원근감) */}
                          <line
                            x1="185"
                            y1="108"
                            x2="185"
                            y2="192"
                            stroke="#94A3B8"
                            strokeWidth="2.5"
                            strokeDasharray="4 2"
                            opacity="0.65"
                          />
                          {/* 앞쪽 양측 금속 체인/막대 */}
                          <line x1="185" y1="108" x2="124" y2="202" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
                          <line x1="185" y1="108" x2="246" y2="202" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
                          <line x1="185" y1="108" x2="126" y2="200" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />

                          {/* 접시 안쪽 뒷면 (동전이 담기는 깊이감) */}
                          <ellipse
                            cx="185"
                            cy="202"
                            rx="68"
                            ry="13"
                            fill="url(#pan-gold-inner)"
                            stroke="#A87412"
                            strokeWidth="2"
                          />

                          {/* 왼쪽 접시 위 3D 입체 동전 (5개 이상은 2단 자동 정렬) */}
                          {leftPan.map((coin, idx) => {
                            const isTwoRows = leftPan.length > 4;
                            const isTopRow = isTwoRows && idx >= 4;
                            const rowCount = isTwoRows ? (isTopRow ? leftPan.length - 4 : 4) : leftPan.length;
                            const rowIdx = isTopRow ? idx - 4 : idx;
                            const offsetX = 185 + (rowIdx - (rowCount - 1) / 2) * 28;
                            const offsetY = isTopRow ? 171 : 193;
                            return (
                              <g key={coin} transform={`translate(${offsetX}, ${offsetY})`}>
                                <ellipse cx="0" cy="11" rx="12" ry="4" fill="rgba(74, 50, 0, 0.28)" />
                                <circle cy="3" r="13" fill="#9E6A0C" />
                                <circle r="13" fill="url(#svg-coin-face)" stroke="#B58214" strokeWidth="1.8" />
                                <circle
                                  r="9.8"
                                  fill="none"
                                  stroke="rgba(255, 255, 255, 0.55)"
                                  strokeWidth="1"
                                  strokeDasharray="2.5 1.5"
                                />
                                <text
                                  textAnchor="middle"
                                  dy="4.3"
                                  fontSize="11.5"
                                  fontWeight="900"
                                  fill="#4A3200"
                                >
                                  {coin}
                                </text>
                              </g>
                            );
                          })}

                          {/* 왼쪽 접시 앞면 입체 볼 + 광택 */}
                          <g filter="url(#scale-soft-shadow)">
                            <path
                              d="M117 202 C119 242, 251 242, 253 202 A68 13 0 0 1 117 202 Z"
                              fill="url(#pan-gold-body)"
                              stroke="#9C6A0C"
                              strokeWidth="2.5"
                            />
                            <path
                              d="M134 217 Q165 232 206 226"
                              fill="none"
                              stroke="rgba(255, 255, 255, 0.45)"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                            />
                            <path
                              d="M117 202 A68 13 0 0 0 253 202"
                              fill="none"
                              stroke="#FFF0B8"
                              strokeWidth="2.2"
                            />
                            <circle cx="124" cy="202" r="3.5" fill="#F6D57A" stroke="#8A5A0C" strokeWidth="1.2" />
                            <circle cx="246" cy="202" r="3.5" fill="#F6D57A" stroke="#8A5A0C" strokeWidth="1.2" />
                          </g>
                        </g>

                        {/* 오른쪽 접시 어셈블리 (역회전으로 중력 방향 수평 유지) */}
                        <g
                          className="scale-pan-hang"
                          style={{
                            transform: `rotate(${-tiltAngle}deg)`,
                            transformOrigin: '615px 103px'
                          }}
                        >
                          {/* 뒤쪽 지지대 */}
                          <line
                            x1="615"
                            y1="108"
                            x2="615"
                            y2="192"
                            stroke="#94A3B8"
                            strokeWidth="2.5"
                            strokeDasharray="4 2"
                            opacity="0.65"
                          />
                          {/* 앞쪽 양측 금속 체인/막대 */}
                          <line x1="615" y1="108" x2="554" y2="202" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
                          <line x1="615" y1="108" x2="676" y2="202" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
                          <line x1="615" y1="108" x2="556" y2="200" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />

                          {/* 접시 안쪽 뒷면 */}
                          <ellipse
                            cx="615"
                            cy="202"
                            rx="68"
                            ry="13"
                            fill="url(#pan-teal-inner)"
                            stroke="#145A52"
                            strokeWidth="2"
                          />

                          {/* 오른쪽 접시 위 3D 입체 동전 (5개 이상은 2단 자동 정렬) */}
                          {rightPan.map((coin, idx) => {
                            const isTwoRows = rightPan.length > 4;
                            const isTopRow = isTwoRows && idx >= 4;
                            const rowCount = isTwoRows ? (isTopRow ? rightPan.length - 4 : 4) : rightPan.length;
                            const rowIdx = isTopRow ? idx - 4 : idx;
                            const offsetX = 615 + (rowIdx - (rowCount - 1) / 2) * 28;
                            const offsetY = isTopRow ? 171 : 193;
                            return (
                              <g key={coin} transform={`translate(${offsetX}, ${offsetY})`}>
                                <ellipse cx="0" cy="11" rx="12" ry="4" fill="rgba(18, 79, 71, 0.3)" />
                                <circle cy="3" r="13" fill="#9E6A0C" />
                                <circle r="13" fill="url(#svg-coin-face)" stroke="#B58214" strokeWidth="1.8" />
                                <circle
                                  r="9.8"
                                  fill="none"
                                  stroke="rgba(255, 255, 255, 0.55)"
                                  strokeWidth="1"
                                  strokeDasharray="2.5 1.5"
                                />
                                <text
                                  textAnchor="middle"
                                  dy="4.3"
                                  fontSize="11.5"
                                  fontWeight="900"
                                  fill="#4A3200"
                                >
                                  {coin}
                                </text>
                              </g>
                            );
                          })}

                          {/* 오른쪽 접시 앞면 입체 볼 + 광택 */}
                          <g filter="url(#scale-soft-shadow)">
                            <path
                              d="M547 202 C549 242, 681 242, 683 202 A68 13 0 0 1 547 202 Z"
                              fill="url(#pan-teal-body)"
                              stroke="#165E56"
                              strokeWidth="2.5"
                            />
                            <path
                              d="M564 217 Q595 232 636 226"
                              fill="none"
                              stroke="rgba(255, 255, 255, 0.38)"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                            />
                            <path
                              d="M547 202 A68 13 0 0 0 683 202"
                              fill="none"
                              stroke="#A7EFE6"
                              strokeWidth="2.2"
                            />
                            <circle cx="554" cy="202" r="3.5" fill="#9DE8DF" stroke="#145A52" strokeWidth="1.2" />
                            <circle cx="676" cy="202" r="3.5" fill="#9DE8DF" stroke="#145A52" strokeWidth="1.2" />
                          </g>
                        </g>
                      </g>

                      {/* 중앙 황동 피벗 축 (저울대 위에 겹쳐 입체 결합감 연출) */}
                      <g filter="url(#scale-soft-shadow)">
                        <circle cx="400" cy="96" r="20" fill="url(#scale-pivot-grad)" stroke="#FAF8F3" strokeWidth="3.5" />
                        <circle cx="400" cy="96" r="12" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
                        <circle
                          cx="400"
                          cy="96"
                          r="6.5"
                          fill={
                            hasWeighedCurrent && lastOutcome === 'balanced'
                              ? '#2A9D8F'
                              : '#FFF3C4'
                          }
                          stroke="#8C4E08"
                          strokeWidth="1.8"
                        />
                      </g>
                    </svg>
                  </div>

                  {/* 좌/우 접시 드롭존 (터치·드래그 공용) */}
                  <div className="pan-drop-zones">
                    <div
                      ref={leftZoneRef}
                      data-testid="left-pan"
                      className={`pan-box is-left ${
                        hoverZone === 'left' || selectedCoin !== null ? 'is-drop-target' : ''
                      }`}
                      onClick={(e) => handleZoneTap('left', e)}
                    >
                      <div className="pan-box-header">
                        <span>왼쪽 접시 ({leftPan.length}개)</span>
                        {selectedCoin !== null && <span>여기를 탭해서 놓기</span>}
                      </div>
                      <div className="coin-row">
                        {leftPan.map((coin) => (
                          <button
                            key={coin}
                            type="button"
                            className={`coin-chip touch-target ${
                              dragState?.isDragging && dragState.coin === coin ? 'is-dragging' : ''
                            }`}
                            onClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => handleCoinPointerDown(coin, e)}
                            onPointerMove={handleCoinPointerMove}
                            onPointerUp={(e) => handleCoinPointerUp(coin, 'left', e)}
                            aria-label={`${coin}번 동전 (왼쪽 접시)`}
                          >
                            {coin}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div
                      ref={rightZoneRef}
                      data-testid="right-pan"
                      className={`pan-box is-right ${
                        hoverZone === 'right' || selectedCoin !== null ? 'is-drop-target' : ''
                      }`}
                      onClick={(e) => handleZoneTap('right', e)}
                    >
                      <div className="pan-box-header">
                        <span>오른쪽 접시 ({rightPan.length}개)</span>
                        {selectedCoin !== null && <span>여기를 탭해서 놓기</span>}
                      </div>
                      <div className="coin-row">
                        {rightPan.map((coin) => (
                          <button
                            key={coin}
                            type="button"
                            className={`coin-chip touch-target ${
                              dragState?.isDragging && dragState.coin === coin ? 'is-dragging' : ''
                            }`}
                            onClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => handleCoinPointerDown(coin, e)}
                            onPointerMove={handleCoinPointerMove}
                            onPointerUp={(e) => handleCoinPointerUp(coin, 'right', e)}
                            aria-label={`${coin}번 동전 (오른쪽 접시)`}
                          >
                            {coin}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 동전 보관 트레이 */}
                  <div
                    ref={trayZoneRef}
                    data-testid="coin-tray"
                    className={`coin-tray ${hoverZone === 'tray' ? 'is-drop-target' : ''}`}
                    onClick={(e) => handleZoneTap('tray', e)}
                  >
                    <div className="coin-tray-header">
                      <span>동전 보관함 ({trayCoins.length}개)</span>
                      <span>
                        {selectedCoin !== null
                          ? `${selectedCoin}번 동전 선택됨 · 왼쪽 또는 오른쪽 접시를 탭하세요`
                          : '동전을 접시로 드래그하거나 탭해서 올리세요'}
                      </span>
                    </div>
                    <div className="coin-row">
                      {trayCoins.map((coin) => (
                        <button
                          key={coin}
                          type="button"
                          className={`coin-chip touch-target ${
                            selectedCoin === coin ? 'is-selected' : ''
                          } ${
                            dragState?.isDragging && dragState.coin === coin ? 'is-dragging' : ''
                          }`}
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => handleCoinPointerDown(coin, e)}
                          onPointerMove={handleCoinPointerMove}
                          onPointerUp={(e) => handleCoinPointerUp(coin, 'tray', e)}
                          aria-label={`${coin}번 동전`}
                        >
                          {coin}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 하단 액션 바 */}
                  <div className="scale-actions">
                    <button
                      type="button"
                      className="btn-secondary touch-target"
                      onClick={handleClearPans}
                      disabled={leftPan.length === 0 && rightPan.length === 0}
                    >
                      접시 비우기
                    </button>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        type="button"
                        className="btn-primary touch-target"
                        onClick={handleWeigh}
                        disabled={leftPan.length === 0 || rightPan.length === 0}
                      >
                        저울 측정하기
                      </button>
                      <button
                        type="button"
                        className="btn-teal touch-target"
                        disabled={!guessEligibility.allowed}
                        title={guessEligibility.reason}
                        onClick={handleOpenGuessModal}
                      >
                        {history.length === 0
                          ? '먼저 1번 이상 재어보세요'
                          : '가짜 동전 찾았어요!'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>

        {/* 우측 33%: 문제 안내, 자동 새 문제 뽑기, 측정 기록, 3단계 힌트 */}
        <aside className="side-pane">
          <section className="side-card">
            <h3>문제 안내</h3>
            <p className="side-desc">{activeItem.description}</p>
            <div className="pill pill-blue" style={{ alignSelf: 'flex-start' }}>
              {statusMessage}
            </div>
            <div className="gen-row">
              <span className="gen-label">새 문제 뽑기</span>
              <div className="gen-btns">
                {(['beginner', 'standard', 'challenge'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className="btn-outline touch-target gen-btn"
                    onClick={() => handleGenerateProblem(tier)}
                  >
                    {tier === 'beginner' ? '입문' : tier === 'standard' ? '기본' : '도전'}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="side-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>측정 기록</h3>
              <button
                type="button"
                className="btn-secondary touch-target"
                style={{ padding: '0 14px', fontSize: '0.9rem' }}
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard();
                }}
              >
                처음부터
              </button>
            </div>
            {history.length === 0 ? (
              <p className="hint-empty">아직 측정한 기록이 없어요. 동전을 같은 개수씩 올려 측정해 보세요.</p>
            ) : (
              <div className="history-list">
                {history.map((rec) => (
                  <div key={rec.step} className="history-row">
                    <div>
                      <strong>{rec.step}회</strong> · 왼 [{rec.left.join(', ')}] vs 오른 [
                      {rec.right.join(', ')}]
                    </div>
                    <span className="history-outcome">{describeOutcome(rec.outcome)}</span>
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

      {/* 드래그 중인 동전 고스트 */}
      {dragState?.isDragging && (
        <div
          className="coin-chip coin-drag-ghost"
          style={{ left: dragState.currentX, top: dragState.currentY }}
        >
          {dragState.coin}
        </div>
      )}

      {/* 정답 제출 모달 */}
      {guessModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="가짜 동전 고르기">
          <div className="modal-card">
            <h2>어느 동전이 가짜일까요?</h2>
            <p>추리해서 찾은 가짜 동전 번호를 골라주세요.</p>

            <div className="choice-grid">
              {allCoins.map((coin) => (
                <button
                  key={coin}
                  type="button"
                  className={`choice-chip touch-target ${guessedCoin === coin ? 'is-selected' : ''}`}
                  onClick={() => {
                    soundFeedback.playTap();
                    setGuessedCoin(coin);
                  }}
                >
                  {coin}번
                </button>
              ))}
            </div>

            {config.weightMode === 'unknown' && (
              <div className="creator-field">
                <label>가짜 동전은 진짜보다 어땠나요? (직접 선택해 주세요)</label>
                <div className="choice-grid">
                  <button
                    type="button"
                    className={`choice-chip touch-target ${
                      guessedDirection === 'lighter' ? 'is-selected' : ''
                    }`}
                    onClick={() => {
                      soundFeedback.playTap();
                      setGuessedDirection('lighter');
                    }}
                  >
                    더 가벼워요
                  </button>
                  <button
                    type="button"
                    className={`choice-chip touch-target ${
                      guessedDirection === 'heavier' ? 'is-selected' : ''
                    }`}
                    onClick={() => {
                      soundFeedback.playTap();
                      setGuessedDirection('heavier');
                    }}
                  >
                    더 무거워요
                  </button>
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary touch-target"
                onClick={() => setGuessModalOpen(false)}
              >
                더 생각해 볼래요
              </button>
              <button
                type="button"
                className="btn-teal touch-target"
                disabled={!canConfirmGuess}
                onClick={() => void handleSubmitGuess()}
              >
                정답 확인하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 해결 축하 모달 */}
      {solvedState?.solved && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="문제 해결">
          <div className="modal-card">
            <h2>멋져요! 가짜 동전을 찾았어요</h2>
            <p>{solvedState.message}</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard();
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
