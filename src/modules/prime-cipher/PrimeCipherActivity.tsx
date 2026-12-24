import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActivityItem, ActivityProps } from '../../core/activity';
import { DEFAULT_CHILD_LABEL } from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { consumePendingItemId } from '../../core/pendingItem';
import { soundFeedback } from '../../core/sound';
import { useActiveDuration } from '../../core/useActiveDuration';
import { HintPanel } from '../../components/HintPanel';
import { TopBar } from '../../components/TopBar';
import {
  CIPHER_LEVELS,
  PRIMES,
  createFactorTree,
  generateCipher,
  getFirstCompositeLeafId,
  getLeafNodes,
  isFactorTreeComplete,
  isPrime,
  layoutFactorTree,
  splitFactorNode,
  type FactorNode
} from './logic';

interface CipherConfig {
  value: number;
  level: number;
}

const DEFAULT_ITEMS: ActivityItem<CipherConfig>[] = [
  {
    id: 'prime-cipher-60',
    module_id: 'prime-cipher',
    title: '암호 60',
    difficulty: 'beginner',
    description: '60을 소수 블록으로 쪼개 보세요.',
    hints: ['짝수니까 2로 나눠 보세요.', '30도 짝수예요. 또 2로 나눠 보세요.', '60 = 2 × 2 × 3 × 5'],
    config: { value: 60, level: 2 }
  }
];

export default function PrimeCipherActivity({ store, childLabel, onExit }: ActivityProps) {
  const [customItems, setCustomItems] = useState<ActivityItem<CipherConfig>[]>([]);
  const [activeItemId, setActiveItemId] = useState<string>(() =>
    consumePendingItemId(DEFAULT_ITEMS[0].id)
  );
  const [generated, setGenerated] = useState<ActivityItem<CipherConfig> | null>(null);
  const [level, setLevel] = useState(2);

  const [tree, setTree] = useState<FactorNode>(() => createFactorTree(DEFAULT_ITEMS[0].config.value));
  const [history, setHistory] = useState<FactorNode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('n-0');
  const [shakeNodeId, setShakeNodeId] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);

  const [message, setMessage] = useState('나무에서 쪼갤 숫자를 고르고, 아래 나눌 소수를 눌러 보세요.');
  const [revealedHint, setRevealedHint] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [creatorPrimes, setCreatorPrimes] = useState<number[]>([]);
  const [savedNote, setSavedNote] = useState('');
  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  useEffect(() => {
    let alive = true;
    store
      .getCustomItems<CipherConfig>('prime-cipher')
      .then((items) => {
        if (alive) setCustomItems(items);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [store]);

  const allItems = useMemo(() => [...DEFAULT_ITEMS, ...customItems], [customItems]);
  const activeItem = useMemo(() => {
    if (generated && activeItemId === generated.id) return generated;
    return allItems.find((item) => item.id === activeItemId) ?? DEFAULT_ITEMS[0];
  }, [allItems, activeItemId, generated]);

  const startItem = useCallback(
    (item: ActivityItem<CipherConfig>) => {
      const nextTree = createFactorTree(item.config.value);
      setActiveItemId(item.id);
      setTree(nextTree);
      setHistory([]);
      setSelectedId(getFirstCompositeLeafId(nextTree));
      setShakeNodeId(null);
      setAttempts(0);
      setRevealedHint(0);
      setMessage('나무에서 쪼갤 숫자를 고르고, 아래 나눌 소수를 눌러 보세요.');
      resetDuration();
    },
    [resetDuration]
  );

  useEffect(() => {
    const pending = allItems.find((item) => item.id === activeItemId);
    if (pending && history.length === 0 && tree.value !== pending.config.value) {
      startItem(pending);
    }
    // 처음 열 때 로비에서 고른 만든 문제를 반영한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allItems]);

  const leaves = useMemo(() => getLeafNodes(tree), [tree]);
  const complete = isFactorTreeComplete(tree);
  const { nodes: positionedNodes, edges: positionedEdges } = useMemo(
    () => layoutFactorTree(tree, 760, 290),
    [tree]
  );

  const selectedLeaf = useMemo(
    () => leaves.find((n) => n.id === selectedId) ?? leaves.find((n) => !isPrime(n.value)) ?? null,
    [leaves, selectedId]
  );

  const triggerShake = (nodeId: string) => {
    setShakeNodeId(nodeId);
    setShakeTick((prev) => prev + 1);
  };

  const handleSplit = (prime: number) => {
    if (complete || !selectedLeaf) return;
    if (isPrime(selectedLeaf.value)) {
      soundFeedback.playGentleNotice();
      setMessage(`${selectedLeaf.value}은(는) 소수라 더 쪼갤 수 없어요. 다른 숫자를 골라 보세요.`);
      return;
    }

    const nextTree = splitFactorNode(tree, selectedLeaf.id, prime);
    setAttempts((prev) => prev + 1);

    if (!nextTree) {
      soundFeedback.playGentleNotice();
      triggerShake(selectedLeaf.id);
      setMessage(`${selectedLeaf.value}은(는) ${prime}(으)로 나눠지지 않아요. 다른 소수를 골라 보세요.`);
      return;
    }

    setShakeNodeId(null);
    setHistory((prev) => [...prev, tree]);
    setTree(nextTree);
    setSelectedId(getFirstCompositeLeafId(nextTree));

    if (isFactorTreeComplete(nextTree)) {
      const sortedPrimes = getLeafNodes(nextTree)
        .map((n) => n.value)
        .sort((a, b) => a - b);
      soundFeedback.playSuccess();
      setMessage(`암호를 풀었어요! ${activeItem.config.value} = ${sortedPrimes.join(' × ')}`);
      void store.saveResult({
        id: createResultId('prime-cipher'),
        child_label: childLabel || DEFAULT_CHILD_LABEL,
        module_id: 'prime-cipher',
        subject: 'math',
        interaction_type: 'puzzle',
        item_id: activeItem.id,
        outcome_type: 'solved',
        is_solved: true,
        attempts: attempts + 1,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: {
          item_id: activeItem.id,
          value: activeItem.config.value,
          level: activeItem.config.level
        },
        finished_at: new Date().toISOString()
      });
    } else {
      soundFeedback.playPlace();
      setMessage(
        `${selectedLeaf.value} → ${prime} × ${selectedLeaf.value / prime}로 쪼갰어요! 남은 합성수도 쪼개 보세요.`
      );
    }
  };

  const handleNewCipher = useCallback(
    (targetLevel: number = level) => {
      const lv = CIPHER_LEVELS[targetLevel - 1] ?? CIPHER_LEVELS[1];
      const { value, factors } = generateCipher(lv);
      const item: ActivityItem<CipherConfig> = {
        id: `prime-cipher-gen-${Date.now()}`,
        module_id: 'prime-cipher',
        title: `암호 ${value}`,
        difficulty: targetLevel <= 2 ? 'beginner' : 'standard',
        description: `${value}을(를) 소수 블록으로 쪼개 보세요.`,
        hints: [
          '짝수면 2, 자릿수 합이 3의 배수면 3으로 나눠 보세요.',
          `소인수는 ${factors.length}개예요.`,
          `${value} = ${factors.join(' × ')}`
        ],
        config: { value, level: targetLevel }
      };
      setGenerated(item);
      startItem(item);
    },
    [level, startItem]
  );

  const handleSelectLevel = (nextLevel: number) => {
    soundFeedback.playTap();
    setLevel(nextLevel);
    handleNewCipher(nextLevel);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    soundFeedback.playTap();
    const prev = history[history.length - 1];
    setHistory(history.slice(0, -1));
    setTree(prev);
    setSelectedId(getFirstCompositeLeafId(prev));
    setShakeNodeId(null);
    setMessage('한 단계 되돌렸어요. 다시 쪼개 보세요.');
  };

  const creatorValue = creatorPrimes.reduce((acc, p) => acc * p, 1);

  const handleSaveCipher = async () => {
    if (creatorPrimes.length < 2) return;
    const item: ActivityItem<CipherConfig> = {
      id: `prime-cipher-custom-${Date.now()}`,
      module_id: 'prime-cipher',
      title: `내 암호 ${creatorValue}`,
      difficulty: 'custom',
      description: `친구에게 낼 암호 ${creatorValue}`,
      hints: [
        '짝수면 2, 자릿수 합이 3의 배수면 3으로 나눠 보세요.',
        `소인수는 ${creatorPrimes.length}개예요.`,
        `${creatorValue} = ${[...creatorPrimes].sort((a, b) => a - b).join(' × ')}`
      ],
      config: { value: creatorValue, level },
      is_custom: true,
      created_at: new Date().toISOString()
    };
    await store.saveCustomItem(item);
    soundFeedback.playSuccess();
    setCustomItems((prev) => [item, ...prev]);
    setCreatorPrimes([]);
    setSavedNote(`암호 ${creatorValue}를 저장했어요! 친구 앞에서 바로 열어 보세요.`);
  };

  const primeLeavesCount = leaves.filter((n) => isPrime(n.value)).length;

  return (
    <div className="app-shell">
      <TopBar title="합성수 암호" subtitle={activeItem.title} showBack onBack={onExit} />

      <div className="activity-workspace">
        <main className="board-pane" aria-label="합성수 암호 보드">
          {/* 난이도 즉시 전환 + 저장된 암호 탭 */}
          <div className="problem-selector-row" role="tablist" aria-label="난이도 및 암호 선택">
            {CIPHER_LEVELS.map((lv) => (
              <button
                key={lv.level}
                type="button"
                role="tab"
                aria-selected={level === lv.level}
                className={`problem-tab touch-target ${level === lv.level ? 'is-active' : ''}`}
                onClick={() => handleSelectLevel(lv.level)}
              >
                {lv.level}단계 ({lv.min}~{lv.max})
              </button>
            ))}
            {customItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`problem-tab is-creator touch-target ${
                  activeItem.id === item.id ? 'is-active' : ''
                }`}
                onClick={() => {
                  soundFeedback.playTap();
                  setGenerated(null);
                  startItem(item);
                }}
              >
                {item.title}
              </button>
            ))}
          </div>

          <div className="rule-banner">
            <div className="rule-badges">
              <span className="pill pill-blue">암호 {activeItem.config.value}</span>
              <span className={`pill ${complete ? 'pill-teal' : 'pill-amber'}`}>
                {complete
                  ? `완성! 소수 ${leaves.length}개 모두 찾음`
                  : `찾은 소수 ${primeLeavesCount}개 · 남은 합성수 ${leaves.length - primeLeavesCount}개`}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-secondary touch-target"
                disabled={history.length === 0}
                onClick={handleUndo}
              >
                ↩ 되돌리기
              </button>
              <button
                type="button"
                className="btn-primary touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  handleNewCipher(level);
                }}
              >
                새 암호 받기
              </button>
            </div>
          </div>

          <div className="board-card">
            <div className="cipher-stage">
              {/* SVG 소인수분해 나무 보드 */}
              <div className="cipher-svg-wrap">
                <svg
                  className="cipher-svg"
                  viewBox="0 0 760 290"
                  role="img"
                  aria-label={`합성수 ${activeItem.config.value} 소인수분해 나무`}
                >
                  <defs>
                    <linearGradient id="cipher-node-composite" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#FFF6D6" />
                      <stop offset="55%" stopColor="#F5C953" />
                      <stop offset="100%" stopColor="#D4951B" />
                    </linearGradient>
                    <linearGradient id="cipher-node-selected" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#7CC6E8" />
                      <stop offset="55%" stopColor="#2A6F97" />
                      <stop offset="100%" stopColor="#194B69" />
                    </linearGradient>
                    <linearGradient id="cipher-node-prime" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#6CD4C6" />
                      <stop offset="55%" stopColor="#2A9D8F" />
                      <stop offset="100%" stopColor="#1B6E64" />
                    </linearGradient>
                    <linearGradient id="cipher-node-split" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#F1F5F9" />
                      <stop offset="100%" stopColor="#DCE4EE" />
                    </linearGradient>
                    <filter id="cipher-shadow" x="-20%" y="-20%" width="140%" height="150%">
                      <feDropShadow
                        dx="0"
                        dy="4"
                        stdDeviation="3.5"
                        floodColor="#1E293B"
                        floodOpacity="0.18"
                      />
                    </filter>
                  </defs>

                  {/* 나무 가지 (부드러운 베지어 곡선) */}
                  {positionedEdges.map((edge) => {
                    const midY = (edge.y1 + edge.y2) / 2;
                    return (
                      <path
                        key={edge.id}
                        d={`M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`}
                        fill="none"
                        stroke="#94A3B8"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* 노드들 */}
                  {positionedNodes.map((node) => {
                    const isSelected = !complete && selectedLeaf?.id === node.id;
                    const isCompositeLeaf = node.isLeaf && !node.isPrimeLeaf;
                    const isShaking = shakeNodeId === node.id;
                    const radius = node.isLeaf ? 28 : 22;

                    const fill = !node.isLeaf
                      ? 'url(#cipher-node-split)'
                      : node.isPrimeLeaf
                      ? 'url(#cipher-node-prime)'
                      : isSelected
                      ? 'url(#cipher-node-selected)'
                      : 'url(#cipher-node-composite)';

                    const stroke = !node.isLeaf
                      ? '#94A3B8'
                      : node.isPrimeLeaf
                      ? '#145A52'
                      : isSelected
                      ? '#0F3750'
                      : '#A87410';

                    const textColor = !node.isLeaf
                      ? '#475569'
                      : node.isPrimeLeaf || isSelected
                      ? '#FFFFFF'
                      : '#4A3200';

                    return (
                      <g
                        key={`${node.id}-${isShaking ? shakeTick : 0}`}
                        transform={`translate(${node.x}, ${node.y})`}
                        style={{ cursor: isCompositeLeaf ? 'pointer' : 'default' }}
                        onClick={() => {
                          if (isCompositeLeaf) {
                            soundFeedback.playTap();
                            setSelectedId(node.id);
                          }
                        }}
                      >
                        <g className={isShaking ? 'cipher-node-shake' : undefined}>
                          {isSelected && (
                            <circle
                              r={radius + 6}
                              fill="none"
                              stroke="#2A6F97"
                              strokeWidth="3"
                              strokeDasharray="6 4"
                              opacity="0.75"
                            />
                          )}
                          <g filter={node.isLeaf ? 'url(#cipher-shadow)' : undefined}>
                            <circle r={radius} fill={fill} stroke={stroke} strokeWidth="2.5" />
                            <path
                              d={`M ${-radius * 0.52} ${-radius * 0.56} Q 0 ${-radius * 0.82} ${radius * 0.52} ${-radius * 0.56}`}
                              fill="none"
                              stroke="rgba(255,255,255,0.45)"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                          </g>
                          <text
                            textAnchor="middle"
                            dy={node.isPrimeLeaf ? '2' : '6'}
                            fontSize={node.value >= 100 ? '15' : '18'}
                            fontWeight="900"
                            fill={textColor}
                          >
                            {node.value}
                          </text>
                          {node.isPrimeLeaf && (
                            <text
                              textAnchor="middle"
                              y="17"
                              fontSize="9.5"
                              fontWeight="800"
                              fill="#D8FAF4"
                            >
                              소수
                            </text>
                          )}
                        </g>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* 현재 안내 메시지 */}
              <div className={`cipher-status-bar ${complete ? 'is-complete' : ''}`}>
                <span>{message}</span>
                {selectedLeaf && !complete && (
                  <strong className="pill pill-blue">선택됨: {selectedLeaf.value}</strong>
                )}
              </div>

              {/* 나눌 소수 버튼 (48px+ 터치 타깃) */}
              <div className="cipher-prime-grid" aria-label="나눌 소수 고르기">
                {PRIMES.map((prime) => (
                  <button
                    key={prime}
                    type="button"
                    className="cipher-prime-btn touch-target"
                    disabled={complete || !selectedLeaf}
                    onClick={() => handleSplit(prime)}
                  >
                    ÷ {prime}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>

        <aside className="side-pane">
          <section className="side-card" aria-label="친구에게 낼 암호 만들기">
            <h3>친구에게 낼 암호 만들기</h3>
            <p className="side-desc">소수 블록을 2~4개 골라 곱하면 나만의 암호가 돼요.</p>
            <div className="choice-grid">
              {PRIMES.map((prime) => (
                <button
                  key={prime}
                  type="button"
                  className="choice-chip touch-target"
                  disabled={creatorPrimes.length >= 4}
                  onClick={() => {
                    soundFeedback.playTap();
                    setCreatorPrimes((prev) => [...prev, prime]);
                    setSavedNote('');
                  }}
                >
                  + {prime}
                </button>
              ))}
            </div>
            <div className="cp-calc-box">
              {creatorPrimes.length === 0 ? (
                <span>소수를 2개 이상 눌러 골라보세요</span>
              ) : (
                <strong>
                  {creatorPrimes.join(' × ')}
                  {creatorPrimes.length >= 2 ? ` = 암호 ${creatorValue}` : ''}
                </strong>
              )}
            </div>
            <div className="choice-grid">
              <button
                type="button"
                className="btn-secondary touch-target"
                disabled={creatorPrimes.length === 0}
                onClick={() => {
                  soundFeedback.playTap();
                  setCreatorPrimes([]);
                }}
              >
                지우기
              </button>
              <button
                type="button"
                className="btn-teal touch-target"
                disabled={creatorPrimes.length < 2}
                onClick={() => void handleSaveCipher()}
              >
                암호 저장하기
              </button>
            </div>
            {savedNote && <p className="mirror-feedback">{savedNote}</p>}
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
