import { useEffect, useState } from 'react';
import { useActivityGuide } from '../core/activityGuideContext';
import { getLocalDateKey, saveHintThought } from '../core/course';
import { soundFeedback } from '../core/sound';

interface HintPanelProps {
  hints: [string, string, string];
  revealedLevel: number; // 0, 1, 2, 3
  onRevealNext: () => void;
  extraTip?: React.ReactNode;
}

const STEP_LABELS = ['힌트 1', '힌트 2', '풀이'] as const;

const QUICK_THOUGHT_CHIPS = [
  '어디서 막혔는지 잘 모르겠어요',
  '규칙을 찾다가 헷갈렸어요',
  '거의 다 왔는데 마지막이 어려워요',
  '다른 방법이 궁금해요'
] as const;

export function HintPanel({ hints, revealedLevel, onRevealNext, extraTip }: HintPanelProps) {
  const { moduleId } = useActivityGuide();
  const [askingThought, setAskingThought] = useState(false);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [customThought, setCustomThought] = useState('');

  useEffect(() => {
    if (revealedLevel < 2 || revealedLevel >= 3) {
      setAskingThought(false);
      setSelectedChip(null);
      setCustomThought('');
    }
  }, [revealedLevel]);

  const canRevealMore = revealedLevel < 3;
  const nextLabel = canRevealMore ? STEP_LABELS[revealedLevel] : null;
  const hasThought = selectedChip !== null || customThought.trim().length > 0;

  const handleRevealClick = () => {
    soundFeedback.playTap();
    if (revealedLevel === 2 && !askingThought) {
      setAskingThought(true);
      return;
    }
    onRevealNext();
  };

  return (
    <section className="hint-section" aria-label="단계별 힌트">
      <div className="hint-header">
        <h3>생각 도우미</h3>
        <span className="hint-step-dots" aria-label={`힌트 ${revealedLevel}단계 열림`}>
          {[1, 2, 3].map((step) => (
            <span
              key={step}
              className={`hint-dot ${revealedLevel >= step ? 'is-active' : ''}`}
            />
          ))}
        </span>
      </div>

      {extraTip && <div className="hint-extra-tip">{extraTip}</div>}

      <div className="hint-list">
        {revealedLevel === 0 ? (
          <p className="hint-empty">
            막히면 아래 버튼을 눌러 <strong>힌트 1 → 힌트 2 → 풀이</strong> 순서로 열어볼 수 있어요.
          </p>
        ) : (
          hints.slice(0, revealedLevel).map((text, idx) => (
            <div
              key={STEP_LABELS[idx]}
              className={`hint-card ${idx === 2 ? 'is-solution' : ''}`}
            >
              <span className="hint-badge">{STEP_LABELS[idx]}</span>
              <p>{text}</p>
            </div>
          ))
        )}
      </div>

      {askingThought && revealedLevel === 2 ? (
        <div className="hint-thought-box">
          <div className="hint-thought-title">풀이를 보기 전에 내 생각을 먼저 골라볼까요?</div>
          <div className="hint-thought-chips">
            {QUICK_THOUGHT_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className={`hint-thought-chip touch-target ${
                  selectedChip === chip ? 'is-selected' : ''
                }`}
                onClick={() => {
                  soundFeedback.playTap();
                  setSelectedChip((prev) => (prev === chip ? null : chip));
                }}
              >
                {chip}
              </button>
            ))}
          </div>
          <input
            type="text"
            className="hint-thought-input"
            placeholder="직접 한 줄로 적어도 돼요 (선택)"
            value={customThought}
            onChange={(e) => setCustomThought(e.target.value)}
          />
          <button
            type="button"
            className="btn-teal touch-target"
            disabled={!hasThought}
            onClick={() => {
              soundFeedback.playTap();
              saveHintThought({
                id: `ht_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                dateKey: getLocalDateKey(),
                moduleId: moduleId ?? 'unknown',
                chip: selectedChip,
                note: customThought.trim(),
                createdAt: new Date().toISOString()
              });
              setAskingThought(false);
              onRevealNext();
            }}
          >
            생각 남기고 풀이 보기
          </button>
        </div>
      ) : (
        canRevealMore &&
        nextLabel && (
          <button
            type="button"
            className="btn-hint-reveal touch-target"
            onClick={handleRevealClick}
          >
            {nextLabel} 보기
          </button>
        )
      )}
    </section>
  );
}
