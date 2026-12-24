import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DIFFICULTY_LABELS, type ActivityProps } from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { soundFeedback } from '../../core/sound';
import { useActiveDuration } from '../../core/useActiveDuration';
import { HintPanel } from '../../components/HintPanel';
import { TopBar } from '../../components/TopBar';
import {
  BOARD_SIZES,
  SOLVER_NODE_CAP,
  SOLVER_TIME_CAP_MS,
  buildNeighborsTable,
  computeRecommendedCandidates,
  createTourSolver,
  getBoardDifficulty,
  getBoardLabel,
  getKnightCandidates,
  getKnightsTourHints,
  isParityBadStart,
  posKey,
  type BoardSize,
  type KnightPos,
  type TourSolver,
  type VerifyStatus
} from './logic';

interface VerifyState {
  sig: string;
  results: Record<string, VerifyStatus>;
  done: boolean;
}

export default function KnightsTourActivity({ store, childLabel, onExit }: ActivityProps) {
  const [size, setSize] = useState<BoardSize>(7);
  const [path, setPath] = useState<KnightPos[]>([]);
  const [revealedHint, setRevealedHint] = useState(0);
  const [hintOverlayOn, setHintOverlayOn] = useState(true);
  const [attempts, setAttempts] = useState(1);
  const [undoCount, setUndoCount] = useState(0);
  const [justMovedKey, setJustMovedKey] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [solvedModalOpen, setSolvedModalOpen] = useState(false);

  const [verifyState, setVerifyState] = useState<VerifyState | null>(null);
  const verifyGenRef = useRef(0);
  const prevFinishedRef = useRef(false);
  const prevStuckRef = useRef(false);
  const lastKnightKeyRef = useRef<string | null>(null);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  const total = size * size;
  const difficulty = getBoardDifficulty(size);
  const hints = useMemo(() => getKnightsTourHints(size), [size]);

  const visited = useMemo(() => {
    const map: Record<string, number> = {};
    path.forEach((p, idx) => {
      map[posKey(p.r, p.c)] = idx + 1;
    });
    return map;
  }, [path]);

  const candidates = useMemo(
    () => getKnightCandidates(size, path, visited),
    [size, path, visited]
  );

  const candMap = useMemo(() => {
    const map: Record<string, (typeof candidates)[number]> = {};
    for (const c of candidates) {
      map[posKey(c.r, c.c)] = c;
    }
    return map;
  }, [candidates]);

  const finished = path.length === total;
  const stuck = path.length > 0 && !finished && candidates.length === 0;
  const cur = path.length > 0 ? path[path.length - 1] : null;
  const badParity = useMemo(() => isParityBadStart(size, path), [size, path]);

  const showDegreeHint = hintOverlayOn && revealedHint >= 2;
  const showVerifyHint = hintOverlayOn && revealedHint >= 3;

  const pathSig = useMemo(
    () => `${size}|${path.map((p) => `${p.r},${p.c}`).join(';')}`,
    [size, path]
  );

  // 3단계 힌트(풀이) 활성화 시 후보별 비동기 백트래킹 검증 수행
  useEffect(() => {
    verifyGenRef.current += 1;
    const gen = verifyGenRef.current;

    if (!showVerifyHint || path.length === 0 || finished || candidates.length === 0) {
      setVerifyState(null);
      return;
    }

    const queue = [...candidates].sort((a, b) => a.degree - b.degree);
    const initialResults: Record<string, VerifyStatus> = {};
    for (const p of queue) {
      initialResults[posKey(p.r, p.c)] = 'checking';
    }
    const results: Record<string, VerifyStatus> = { ...initialResults };
    setVerifyState({ sig: pathSig, results: { ...results }, done: false });

    const blocked = new Uint8Array(size * size);
    for (const p of path) {
      blocked[p.r * size + p.c] = 1;
    }
    const nb = buildNeighborsTable(size);

    let qi = 0;
    let current: TourSolver | null = null;
    let currentKey = '';
    let currentStart = 0;
    let timeoutId: number | null = null;

    const nowMs = () =>
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();

    const pump = () => {
      if (gen !== verifyGenRef.current) return;
      const deadline = nowMs() + 12;
      let resolvedAny = false;

      while (qi < queue.length) {
        if (!current) {
          const p = queue[qi];
          currentKey = posKey(p.r, p.c);
          current = createTourSolver(size, nb, blocked, p.r * size + p.c, SOLVER_NODE_CAP);
          currentStart = nowMs();
        }
        if (!current.status) {
          if (nowMs() - currentStart > SOLVER_TIME_CAP_MS) {
            current.status = 'unknown';
          } else if (current.step) {
            current.step(deadline);
            if (!current.status && nowMs() - currentStart > SOLVER_TIME_CAP_MS) {
              current.status = 'unknown';
            }
          }
        }
        if (current.status) {
          results[currentKey] = current.status;
          resolvedAny = true;
          qi += 1;
          current = null;
          currentKey = '';
          if (nowMs() >= deadline) break;
        } else {
          break;
        }
      }

      if (qi >= queue.length) {
        setVerifyState({ sig: pathSig, results: { ...results }, done: true });
        return;
      }
      if (resolvedAny) {
        setVerifyState({ sig: pathSig, results: { ...results }, done: false });
      }
      if (gen === verifyGenRef.current) {
        timeoutId = window.setTimeout(pump, 0);
      }
    };

    timeoutId = window.setTimeout(pump, 0);
    return () => {
      verifyGenRef.current += 1;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [showVerifyHint, pathSig, size, path, finished, candidates]);

  const activeVerify = verifyState && verifyState.sig === pathSig ? verifyState : null;
  const vResults = activeVerify ? activeVerify.results : null;
  const vDone = activeVerify ? activeVerify.done : false;

  const recommended = useMemo(
    () => (vResults ? computeRecommendedCandidates(candidates, vResults) : {}),
    [candidates, vResults]
  );

  const recList = useMemo(
    () => candidates.filter((p) => recommended[posKey(p.r, p.c)]),
    [candidates, recommended]
  );

  const allInfeasible = Boolean(
    vResults &&
      vDone &&
      candidates.length > 0 &&
      candidates.every((p) => vResults[posKey(p.r, p.c)] === 'infeasible')
  );

  const unknownCount = vResults
    ? candidates.filter((p) => vResults[posKey(p.r, p.c)] === 'unknown').length
    : 0;
  const infeasibleCount = vResults
    ? candidates.filter((p) => vResults[posKey(p.r, p.c)] === 'infeasible').length
    : 0;

  // 막힘 또는 완주 시 효과음 및 기록 저장
  useEffect(() => {
    if (stuck && !prevStuckRef.current) {
      soundFeedback.playGentleNotice();
      setShakeTick((prev) => prev + 1);
    }
    prevStuckRef.current = stuck;
  }, [stuck]);

  useEffect(() => {
    if (finished && !prevFinishedRef.current) {
      soundFeedback.playSuccess();
      setSolvedModalOpen(true);
      const startPos = path[0];
      void store.saveResult({
        id: createResultId('kt'),
        child_label: childLabel,
        module_id: 'knights-tour',
        subject: 'math',
        interaction_type: 'puzzle',
        item_id: `kt-${size}x${size}`,
        outcome_type: 'solved',
        is_solved: true,
        attempts,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: {
          board_size: size,
          total_cells: total,
          start_pos: startPos ? `${startPos.r},${startPos.c}` : null,
          undo_count: undoCount
        },
        finished_at: new Date().toISOString()
      });
    }
    prevFinishedRef.current = finished;
  }, [
    finished,
    path,
    store,
    childLabel,
    size,
    total,
    attempts,
    getDurationSec,
    revealedHint,
    undoCount
  ]);

  const resetBoard = useCallback(
    (nextSize?: BoardSize, incrementAttempts = false) => {
      if (nextSize !== undefined) setSize(nextSize);
      setPath([]);
      setJustMovedKey(null);
      setSolvedModalOpen(false);
      setVerifyState(null);
      prevFinishedRef.current = false;
      prevStuckRef.current = false;
      lastKnightKeyRef.current = null;
      if (incrementAttempts) {
        setAttempts((prev) => prev + 1);
        setHintOverlayOn(false);
      } else {
        setAttempts(1);
        setUndoCount(0);
        setRevealedHint(0);
        setHintOverlayOn(true);
      }
      resetDuration();
    },
    [resetDuration]
  );

  const handleCellClick = (r: number, c: number) => {
    if (finished) return;
    if (path.length === 0) {
      soundFeedback.playPlace();
      setPath([{ r, c }]);
      setJustMovedKey(posKey(r, c));
      return;
    }
    if (candMap[posKey(r, c)]) {
      soundFeedback.playPlace();
      setPath((prev) => [...prev, { r, c }]);
      setJustMovedKey(posKey(r, c));
    }
  };

  const handleUndo = () => {
    if (path.length === 0) return;
    soundFeedback.playTap();
    setPath((prev) => prev.slice(0, -1));
    setUndoCount((prev) => prev + 1);
    setJustMovedKey(null);
    setSolvedModalOpen(false);
    prevFinishedRef.current = false;
  };

  const progressPct = Math.round((path.length / total) * 100);
  const pathPoints = path.map((p) => `${p.c + 0.5},${p.r + 0.5}`).join(' ');

  // 기사 이동 애니메이션 여부 결정
  const curKey = cur ? posKey(cur.r, cur.c) : null;
  const shouldAnimateKnight =
    curKey !== null && lastKnightKeyRef.current !== null && lastKnightKeyRef.current !== curKey;
  useEffect(() => {
    lastKnightKeyRef.current = curKey;
  }, [curKey]);

  let statusTitle = '출발 칸을 골라주세요';
  let statusSub = `${size}×${size} 보드, 총 ${total}칸이에요. 아무 칸이나 눌러 시작해 보세요.${
    size % 2 === 1 ? ' 홀수 보드는 모서리와 같은 색 칸에서 출발해야 완주할 수 있어요.' : ''
  }`;
  let statusTone: 'normal' | 'win' | 'stuck' = 'normal';

  if (finished) {
    statusTone = 'win';
    statusTitle = `완주 성공! ${total}칸을 모두 방문했어요`;
    statusSub = '기사의 여행을 완성했어요! 다른 크기의 보드에도 도전해 보세요.';
  } else if (stuck) {
    statusTone = 'stuck';
    statusTitle = '막혔어요 — 더 갈 곳이 없어요';
    statusSub = `${path.length}칸까지 왔어요. 한 수 되돌리거나 처음부터 다시 시도해 보세요.`;
  } else if (allInfeasible) {
    statusTone = 'stuck';
    statusTitle = '이 위치에서는 완주할 수 없어요';
    statusSub = '갈 수 있는 모든 칸이 완주 불가능(빨강 ✕)이에요. 한 수 되돌리기를 눌러보세요.';
  } else if (path.length > 0) {
    statusTitle = '다음 칸을 선택하세요';
    if (showVerifyHint) {
      if (!vDone) {
        statusSub =
          recList.length > 0
            ? '완주 가능성을 확인하고 있어요. 노란 추천 칸은 이미 완주 경로가 검증됐어요.'
            : '각 후보 칸의 완주 가능성을 확인하고 있어요…';
      } else if (recList.length > 0) {
        statusSub = `노란 추천 칸(이어지는 이동 ${recList[0].degree}개${
          recList.length > 1 ? `, ${recList.length}곳` : ''
        })은 완주 경로가 검증됐어요.${infeasibleCount > 0 ? ' 빨강 ✕ 칸은 막히는 길이에요.' : ''}`;
      } else if (unknownCount > 0) {
        statusSub = '회색 ? 칸은 탐색 상한 내 판정 보류예요. 되돌리거나 직접 선택해 보세요.';
      } else {
        statusSub = '되돌리기를 눌러 다른 길로 돌아가 보세요.';
      }
    } else if (showDegreeHint) {
      statusSub = `후보 칸 ${candidates.length}곳에 이어지는 이동 수가 표시돼요. 숫자가 작은 칸을 먼저 가면 막힘이 줄어들어요.`;
    } else {
      statusSub = `갈 수 있는 칸 ${candidates.length}곳이 점으로 표시돼요. 남은 칸 ${total - path.length}칸.`;
    }
  }

  return (
    <div className="app-shell">
      <TopBar
        title="기사의 여행"
        subtitle={`${getBoardLabel(size)} · 모든 칸 한 번씩 방문하기`}
        showBack
        onBack={onExit}
      />

      <div className="activity-workspace">
        <main className="board-pane">
          <div className="problem-selector-row" role="tablist" aria-label="보드 크기 선택">
            {BOARD_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === size}
                className={`problem-tab touch-target ${s === size ? 'is-active' : ''}`}
                onClick={() => {
                  if (s !== size) {
                    soundFeedback.playTap();
                    resetBoard(s, false);
                  }
                }}
              >
                {getBoardLabel(s)}
              </button>
            ))}
          </div>

          <div className="rule-banner">
            <div className="rule-badges">
              <span className="pill pill-blue">{DIFFICULTY_LABELS[difficulty]}</span>
              <span className="pill pill-teal">
                방문 {path.length} / {total}칸 ({progressPct}%)
              </span>
              {badParity && (
                <span className="pill pill-coral">
                  홀수 판 힌트: 모서리와 같은 색 칸에서 시작해야 끝까지 갈 수 있어요
                </span>
              )}
            </div>
            <div className="kt-progress-bar" aria-hidden="true">
              <div className="kt-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="board-card kt-board-card">
            <div
              key={shakeTick}
              className={`kt-board-frame ${shakeTick > 0 && stuck ? 'is-shaking' : ''}`}
              style={
                {
                  '--kt-num-cqw': (40 / size).toFixed(2),
                  '--kt-knight-cqw': (92 / size).toFixed(2)
                } as React.CSSProperties
              }
            >
              <div
                className={`kt-board ${showDegreeHint ? 'hint-degree' : ''} ${
                  showVerifyHint ? 'hint-verify' : ''
                }`}
              >
                <div
                  className="kt-grid"
                  style={{
                    gridTemplateColumns: `repeat(${size}, 1fr)`,
                    gridTemplateRows: `repeat(${size}, 1fr)`
                  }}
                >
                  {Array.from({ length: size }, (_, r) =>
                    Array.from({ length: size }, (_, c) => {
                      const k = posKey(r, c);
                      const order = visited[k];
                      const cand = candMap[k];
                      const isCurrent = cur !== null && cur.r === r && cur.c === c;
                      const vStatus = cand && vResults ? vResults[k] : undefined;
                      const isRec = Boolean(cand && recommended[k]);
                      const isDead = Boolean(cand && cand.degree === 0 && path.length + 1 < total);
                      const isLightSq = (r + c) % 2 === 0;

                      let fillStyle: React.CSSProperties | undefined;
                      if (order) {
                        const t = total > 1 ? (order - 1) / (total - 1) : 0;
                        const hue = Math.round(152 + t * 168);
                        const light = isLightSq ? 82 : 42;
                        fillStyle = {
                          '--kt-fill': `hsl(${hue} ${isLightSq ? 60 : 50}% ${light}%)`
                        } as React.CSSProperties;
                      }

                      const classes = [
                        'kt-cell',
                        isLightSq ? 'is-light' : 'is-dark',
                        order ? 'is-visited' : '',
                        isCurrent ? 'is-current' : '',
                        cand ? 'is-candidate' : '',
                        vStatus ? `verify-${vStatus}` : '',
                        isRec ? 'is-recommended' : '',
                        isDead ? 'is-dead' : '',
                        order && justMovedKey === k ? 'just-visited' : ''
                      ]
                        .filter(Boolean)
                        .join(' ');

                      const vSymbol =
                        vStatus === 'feasible'
                          ? '✓'
                          : vStatus === 'infeasible'
                            ? '✕'
                            : vStatus === 'unknown'
                              ? '?'
                              : vStatus === 'checking'
                                ? '…'
                                : '';

                      return (
                        <button
                          key={k}
                          type="button"
                          className={classes}
                          style={fillStyle}
                          aria-label={`${r + 1}행 ${c + 1}열${
                            isCurrent
                              ? `, 기사 위치, ${order}번째`
                              : order
                                ? `, ${order}번째 방문함`
                                : cand
                                  ? ', 이동 가능'
                                  : ''
                          }`}
                          onClick={() => handleCellClick(r, c)}
                        >
                          {cand && showDegreeHint && (
                            <span className="kt-degree">{cand.degree}</span>
                          )}
                          {cand && showVerifyHint && vSymbol && (
                            <span className="kt-verify-tag" aria-hidden="true">
                              {vSymbol}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* 이동 경로 SVG */}
                <svg
                  className="kt-path-svg"
                  viewBox={`0 0 ${size} ${size}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="ktPathGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#2A9D8F" />
                      <stop offset="40%" stopColor="#0EA5E9" />
                      <stop offset="75%" stopColor="#8B5CF6" />
                      <stop offset="100%" stopColor="#EC4899" />
                    </linearGradient>
                  </defs>
                  <polyline
                    className="kt-path-glow"
                    fill="none"
                    stroke="url(#ktPathGrad)"
                    strokeWidth="0.16"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pathPoints}
                  />
                  <polyline
                    className="kt-path-line"
                    fill="none"
                    stroke="url(#ktPathGrad)"
                    strokeWidth="0.07"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pathPoints}
                  />
                </svg>

                {/* 방문 순서 배지 */}
                <div
                  className="kt-num-layer"
                  aria-hidden="true"
                  style={{
                    gridTemplateColumns: `repeat(${size}, 1fr)`,
                    gridTemplateRows: `repeat(${size}, 1fr)`
                  }}
                >
                  {Array.from({ length: size }, (_, r) =>
                    Array.from({ length: size }, (_, c) => {
                      const k = posKey(r, c);
                      const ord = visited[k];
                      const isCur = cur !== null && cur.r === r && cur.c === c;
                      return (
                        <span key={k}>
                          {ord && !isCur ? <b>{ord}</b> : null}
                        </span>
                      );
                    })
                  )}
                </div>

                {/* 기사 오버레이 */}
                {cur && (
                  <div
                    className={`kt-knight ${shouldAnimateKnight ? '' : 'no-trans'}`}
                    aria-hidden="true"
                    style={{
                      width: `${100 / size}%`,
                      height: `${100 / size}%`,
                      transform: `translate(${cur.c * 100}%, ${cur.r * 100}%)`
                    }}
                  >
                    <span className="kt-knight-glyph">♞</span>
                    <span className="kt-knight-badge">{path.length}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        <aside className="side-pane">
          <section className="side-card">
            <h3 className={`kt-status-title is-${statusTone}`}>{statusTitle}</h3>
            <p className="side-desc">{statusSub}</p>

            <div className="kt-action-row">
              <button
                type="button"
                className="btn-secondary touch-target"
                disabled={path.length === 0}
                onClick={handleUndo}
              >
                ↩ 한 수 되돌리기
              </button>
              <button
                type="button"
                className="btn-outline touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard(undefined, true);
                }}
              >
                ↻ 처음부터
              </button>
            </div>
          </section>

          {showVerifyHint && (
            <section className="side-card" aria-label="완주 검증 범례">
              <h3>완주 검증 표시</h3>
              <div className="kt-legend">
                <span className="kt-legend-item">
                  <span className="kt-dot is-ok">✓</span> 초록 · 완주 가능
                </span>
                <span className="kt-legend-item">
                  <span className="kt-dot is-no">✕</span> 빨강 · 완주 불가
                </span>
                <span className="kt-legend-item">
                  <span className="kt-dot is-hold">?</span> 회색 · 판정 보류
                </span>
                <span className="kt-legend-item">
                  <span className="kt-dot is-rec">★</span> 노랑 · 추천 길
                </span>
              </div>
            </section>
          )}

          <HintPanel
            hints={hints}
            revealedLevel={revealedHint}
            onRevealNext={() => {
              setHintOverlayOn(true);
              setRevealedHint((prev) => Math.min(3, prev + 1));
            }}
            extraTip={
              revealedHint >= 2 ? (
                <button
                  type="button"
                  className="btn-outline touch-target"
                  style={{
                    width: '100%',
                    borderColor: hintOverlayOn ? '#2A9D8F' : undefined,
                    background: hintOverlayOn ? '#E7F6F3' : undefined,
                    color: hintOverlayOn ? '#207D72' : undefined
                  }}
                  onClick={() => {
                    soundFeedback.playTap();
                    setHintOverlayOn((prev) => !prev);
                  }}
                >
                  {hintOverlayOn ? '보드 힌트 켜짐 · 끄기' : '보드 힌트 꺼짐 · 다시 켜기'}
                </button>
              ) : undefined
            }
          />

          <section className="side-card">
            <h3>이동 규칙</h3>
            <p className="side-desc">
              기사는 <strong>L자</strong>(두 칸 이동 + 옆으로 한 칸)로만 움직여요. 이미 밟은 칸은
              다시 갈 수 없으며, <strong>모든 칸</strong>을 방문하면 성공이에요!
            </p>
          </section>
        </aside>
      </div>

      {solvedModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="기사의 여행 완주">
          <div className="modal-card">
            <h2>{size}×{size} 보드 완주 성공!</h2>
            <p>
              총 {total}칸을 한 번씩 모두 밟으며 멋진 경로를 완성했어요. 같은 보드에서 다른 출발
              칸으로 도전하거나, 더 큰 보드에 도전해 볼까요?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  resetBoard(undefined, true);
                }}
              >
                같은 크기 다시 하기
              </button>
              {size < 10 && (
                <button
                  type="button"
                  className="btn-primary touch-target"
                  onClick={() => {
                    soundFeedback.playTap();
                    const nextSize = BOARD_SIZES[BOARD_SIZES.indexOf(size) + 1] ?? size;
                    resetBoard(nextSize, false);
                  }}
                >
                  {size + 1}×{size + 1} 도전하기
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
