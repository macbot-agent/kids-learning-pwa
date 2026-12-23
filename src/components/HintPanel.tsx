import { soundFeedback } from '../core/sound';

interface HintPanelProps {
  hints: [string, string, string];
  revealedLevel: number; // 0, 1, 2, 3
  onRevealNext: () => void;
  extraTip?: React.ReactNode;
}

const STEP_LABELS = ['힌트 1', '힌트 2', '풀이'] as const;

export function HintPanel({ hints, revealedLevel, onRevealNext, extraTip }: HintPanelProps) {
  const canRevealMore = revealedLevel < 3;
  const nextLabel = canRevealMore ? STEP_LABELS[revealedLevel] : null;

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

      {canRevealMore && nextLabel && (
        <button
          type="button"
          className="btn-hint-reveal touch-target"
          onClick={() => {
            soundFeedback.playTap();
            onRevealNext();
          }}
        >
          {nextLabel} 보기
        </button>
      )}
    </section>
  );
}
