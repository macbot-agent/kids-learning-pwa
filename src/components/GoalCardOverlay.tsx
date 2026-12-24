import { useEffect, useState } from 'react';
import { soundFeedback } from '../core/sound';
import type { ModuleGuide } from '../data/moduleGuides';

interface GoalCardOverlayProps {
  guide: ModuleGuide;
  isFirstVisit: boolean;
  onStart: () => void;
}

export function GoalCardOverlay({ guide, isFirstVisit, onStart }: GoalCardOverlayProps) {
  const [activeStep, setActiveStep] = useState(0);

  // 3~5초 짧은 루프 시범 (1.6초마다 1→2→3단계 순환)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 3);
    }, 1600);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className="modal-backdrop goal-card-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${guide.title} 목표 카드`}
    >
      <div className="goal-card">
        <div className="goal-card-top">
          <span className="pill pill-blue">{isFirstVisit ? '처음 만나는 활동' : '활동 방법'}</span>
          <h2>{guide.title}</h2>
        </div>

        <div className="goal-card-summary">
          <div className="goal-row">
            <span className="goal-tag is-goal">목표</span>
            <strong>{guide.goal}</strong>
          </div>
          <div className="goal-row">
            <span className="goal-tag is-win">완료</span>
            <span>{guide.winCondition}</span>
          </div>
        </div>

        <div className="goal-demo-strip" aria-label="3단계 시범">
          {guide.demoSteps.map((step, idx) => (
            <button
              key={step.label}
              type="button"
              className={`goal-demo-step ${activeStep === idx ? 'is-active' : ''}`}
              onClick={() => {
                soundFeedback.playTap();
                setActiveStep(idx);
              }}
            >
              <span className="goal-demo-num">{idx + 1}</span>
              <span className="goal-demo-icon" aria-hidden="true">
                {step.icon}
              </span>
              <span className="goal-demo-label">{step.label}</span>
            </button>
          ))}
        </div>

        <div className="goal-card-actions">
          <button
            type="button"
            className="btn-primary touch-target goal-start-btn"
            onClick={() => {
              soundFeedback.playTap();
              onStart();
            }}
          >
            바로 시작하기
          </button>
        </div>
      </div>
    </div>
  );
}
