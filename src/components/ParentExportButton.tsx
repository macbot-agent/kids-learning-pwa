import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActivityStore } from '../core/activity';
import { soundFeedback } from '../core/sound';

const HOLD_DURATION_MS = 3000;

interface ParentExportButtonProps {
  store: ActivityStore;
  childLabel: string;
}

export function ParentExportButton({ store, childLabel }: ParentExportButtonProps) {
  const [progress, setProgress] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  const cancelHold = useCallback(() => {
    startTimeRef.current = null;
    triggeredRef.current = false;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress(0);
  }, []);

  const triggerDownload = useCallback(async () => {
    try {
      const payload = await store.exportAll(childLabel);
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `learning-app-export-${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      soundFeedback.playSuccess();
      setToast(`기록 ${payload.results.length}건 내보내기 완료`);
      window.setTimeout(() => setToast(null), 3200);
    } catch {
      setToast('기록 내보내기에 실패했어요');
      window.setTimeout(() => setToast(null), 3200);
    }
  }, [store, childLabel]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    startTimeRef.current = performance.now();
    triggeredRef.current = false;

    const tick = (now: number) => {
      if (startTimeRef.current === null) return;
      const elapsed = now - startTimeRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setProgress(ratio);

      if (ratio >= 1 && !triggeredRef.current) {
        triggeredRef.current = true;
        cancelHold();
        void triggerDownload();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="parent-export-wrap">
      {toast && (
        <div className="parent-export-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
      <button
        type="button"
        className="parent-export-btn touch-target"
        onPointerDown={handlePointerDown}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onPointerLeave={cancelHold}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="기록 내보내기 (길게 누르기)"
        title="기록 내보내기"
      >
        <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke="rgba(30, 41, 59, 0.12)"
            strokeWidth="2.5"
          />
          {progress > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#2A6F97"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 18 18)"
            />
          )}
          <path
            d="M18 12v8m0 0l-3-3m3 3l3-3M13 23h10"
            fill="none"
            stroke="rgba(30, 41, 59, 0.35)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
