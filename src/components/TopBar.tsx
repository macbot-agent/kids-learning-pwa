import { useState } from 'react';
import { soundFeedback } from '../core/sound';

interface TopBarProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}

export function TopBar({ title, subtitle, showBack, onBack, rightSlot }: TopBarProps) {
  const [muted, setMuted] = useState(() => soundFeedback.isMuted());

  const handleToggleMute = () => {
    const nextMuted = soundFeedback.toggleMuted();
    setMuted(nextMuted);
  };

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        {showBack && onBack && (
          <button
            type="button"
            className="btn-icon-text touch-target"
            onClick={() => {
              soundFeedback.playTap();
              onBack();
            }}
            aria-label="로비로 돌아가기"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M15 18l-6-6 6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>로비</span>
          </button>
        )}
        <div className="top-bar-titles">
          <h1 className="top-bar-title">{title}</h1>
          {subtitle && <span className="top-bar-subtitle">{subtitle}</span>}
        </div>
      </div>

      <div className="top-bar-right">
        {rightSlot}
        <button
          type="button"
          className={`btn-mute touch-target ${muted ? 'is-muted' : ''}`}
          onClick={handleToggleMute}
          aria-pressed={muted}
          aria-label={muted ? '소리 켜기' : '소리 끄기'}
        >
          {muted ? (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M11 5L6 9H2v6h4l5 4V5z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M11 5L6 9H2v6h4l5 4V5z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M15.5 8.5a5 5 0 0 1 0 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M18.5 5.5a9 9 0 0 1 0 13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )}
          <span>{muted ? '소리 꺼짐' : '소리 켜짐'}</span>
        </button>
      </div>
    </header>
  );
}
