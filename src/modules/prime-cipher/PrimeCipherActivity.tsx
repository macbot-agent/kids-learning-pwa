import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActivityItem, ActivityProps } from '../../core/activity';
import { DEFAULT_CHILD_LABEL } from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { consumePendingItemId } from '../../core/pendingItem';
import { soundFeedback } from '../../core/sound';
import { useActiveDuration } from '../../core/useActiveDuration';
import { HintPanel } from '../../components/HintPanel';
import { TopBar } from '../../components/TopBar';
import { CIPHER_LEVELS, PRIMES, generateCipher, isComplete, isPrime, splitBlock } from './logic';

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
  const [blocks, setBlocks] = useState<number[]>([DEFAULT_ITEMS[0].config.value]);
  const [history, setHistory] = useState<number[][]>([]);
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState('쪼갤 블록을 고르고, 나눌 소수를 눌러 보세요.');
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
      setActiveItemId(item.id);
      setBlocks([item.config.value]);
      setHistory([]);
      setSelected(0);
      setAttempts(0);
      setRevealedHint(0);
      setMessage('쪼갤 블록을 고르고, 나눌 소수를 눌러 보세요.');
      resetDuration();
    },
    [resetDuration]
  );

  useEffect(() => {
    const pending = allItems.find((item) => item.id === activeItemId);
    if (pending && blocks.length === 1 && blocks[0] !== pending.config.value) {
      startItem(pending);
    }
    // 처음 열 때 로비에서 고른 만든 문제를 반영한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allItems]);

  const complete = isComplete(blocks);

  const handleSplit = (prime: number) => {
    if (complete) return;
    const block = blocks[selected];
    if (block === undefined) return;
    if (isPrime(block)) {
      setMessage(`${block}은(는) 소수라 더 쪼갤 수 없어요. 다른 블록을 골라 보세요.`);
      return;
    }
    const parts = splitBlock(block, prime);
    setAttempts((prev) => prev + 1);
    if (!parts) {
      soundFeedback.playTap();
      setMessage(`${block}은(는) ${prime}(으)로 나눠지지 않아요. 다른 소수를 골라 보세요.`);
      return;
    }
    const next = [...blocks];
    next.splice(selected, 1, parts[0], parts[1]);
    setHistory((prev) => [...prev, blocks]);
    setBlocks(next);
    setSelected(next.findIndex((b) => !isPrime(b)) >= 0 ? next.findIndex((b) => !isPrime(b)) : 0);
    if (isComplete(next)) {
      soundFeedback.playSuccess();
      setMessage(`암호를 풀었어요! ${activeItem.config.value} = ${[...next].sort((a, b) => a - b).join(' × ')}`);
      void store.saveResult({
        id: createResultId('prime-cipher'),
        child_label: childLabel || DEFAULT_CHILD_LABEL,
        module_id: 'prime-cipher',
        subject: 'math',
        interaction_type: 'puzzle',
        outcome_type: 'solved',
        attempts: attempts + 1,
        duration_sec: getDurationSec(),
        max_hint_level: revealedHint,
        detail_json: { item_id: activeItem.id, value: activeItem.config.value, level: activeItem.config.level },
        finished_at: new Date().toISOString()
      });
    } else {
      setMessage(`${block} = ${parts[0]} × ${parts[1]}. 남은 블록도 소수로 쪼개 보세요.`);
    }
  };

  const handleNewCipher = () => {
    const lv = CIPHER_LEVELS[level - 1];
    const { value, factors } = generateCipher(lv);
    const item: ActivityItem<CipherConfig> = {
      id: `prime-cipher-gen-${Date.now()}`,
      module_id: 'prime-cipher',
      title: `암호 ${value}`,
      difficulty: level <= 2 ? 'beginner' : 'standard',
      description: `${value}을(를) 소수 블록으로 쪼개 보세요.`,
      hints: [
        '짝수면 2, 자릿수 합이 3의 배수면 3으로 나눠 보세요.',
        `소인수는 ${factors.length}개예요.`,
        `${value} = ${factors.join(' × ')}`
      ],
      config: { value, level }
    };
    setGenerated(item);
    startItem(item);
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
    setCustomItems((prev) => [...prev, item]);
    setCreatorPrimes([]);
    setSavedNote(`암호 ${creatorValue}를 저장했어요. 로비 “친구에게 보여주기”에서 바로 열 수 있어요.`);
  };

  return (
    <div className="app-shell">
      <TopBar title="합성수 암호" subtitle={activeItem.title} showBack onBack={onExit} />
      <div className="activity-workspace">
        <main className="board-pane" aria-label="합성수 암호 보드">
          <p className="side-desc">{message}</p>
          <div className="choice-grid" aria-label="숫자 블록">
            {blocks.map((block, idx) => (
              <button
                key={`${idx}-${block}`}
                type="button"
                className={`choice-chip touch-target ${selected === idx ? 'is-selected' : ''}`}
                onClick={() => setSelected(idx)}
              >
                {block}
                {isPrime(block) ? ' · 소수' : ''}
              </button>
            ))}
          </div>
          <h4 className="free-play-subhead">나눌 소수 고르기</h4>
          <div className="choice-grid">
            {PRIMES.map((prime) => (
              <button
                key={prime}
                type="button"
                className="choice-chip touch-target"
                onClick={() => handleSplit(prime)}
              >
                ÷ {prime}
              </button>
            ))}
          </div>
          <div className="choice-grid">
            <button
              type="button"
              className="btn-secondary touch-target"
              disabled={history.length === 0}
              onClick={() => {
                const prev = history[history.length - 1];
                setHistory(history.slice(0, -1));
                setBlocks(prev);
                setSelected(0);
              }}
            >
              되돌리기
            </button>
            <button type="button" className="btn-primary touch-target" onClick={handleNewCipher}>
              새 암호 받기
            </button>
          </div>
          <div className="choice-grid" aria-label="난이도">
            {CIPHER_LEVELS.map((lv) => (
              <button
                key={lv.level}
                type="button"
                className={`choice-chip touch-target ${level === lv.level ? 'is-selected' : ''}`}
                onClick={() => setLevel(lv.level)}
              >
                {lv.level}단계 {lv.min}~{lv.max}
              </button>
            ))}
          </div>
          {allItems.length > 1 && (
            <>
              <h4 className="free-play-subhead">저장된 암호</h4>
              <div className="choice-grid">
                {allItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`choice-chip touch-target ${activeItem.id === item.id ? 'is-selected' : ''}`}
                    onClick={() => startItem(item)}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </>
          )}
        </main>
        <aside className="side-pane">
          <section aria-label="친구에게 낼 암호 만들기">
            <h3>친구에게 낼 암호 만들기</h3>
            <p className="side-desc">소수 블록을 2~4개 골라 곱하면 암호가 돼요.</p>
            <div className="choice-grid">
              {PRIMES.map((prime) => (
                <button
                  key={prime}
                  type="button"
                  className="choice-chip touch-target"
                  disabled={creatorPrimes.length >= 4}
                  onClick={() => setCreatorPrimes((prev) => [...prev, prime])}
                >
                  + {prime}
                </button>
              ))}
            </div>
            <p>
              고른 소수: {creatorPrimes.length ? creatorPrimes.join(' × ') : '없음'}
              {creatorPrimes.length >= 2 ? ` = 암호 ${creatorValue}` : ''}
            </p>
            <div className="choice-grid">
              <button
                type="button"
                className="btn-secondary touch-target"
                onClick={() => setCreatorPrimes([])}
              >
                지우기
              </button>
              <button
                type="button"
                className="btn-primary touch-target"
                disabled={creatorPrimes.length < 2}
                onClick={() => void handleSaveCipher()}
              >
                암호 저장하기
              </button>
            </div>
            {savedNote && <p className="weekly-map-caption">{savedNote}</p>}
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
