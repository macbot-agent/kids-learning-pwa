import { useCallback, useEffect, useRef } from 'react';

const IDLE_PAUSE_MS = 60_000;

/**
 * 내부 기록 전용 active duration 측정 훅.
 * 화면에는 절대 노출하지 않으며, 60초 동안 사용자 조작이 없으면 자동 일시정지한다.
 */
export function useActiveDuration() {
  const accumulatedMsRef = useRef(0);
  const lastActiveTickRef = useRef<number>(Date.now());
  const lastInteractionRef = useRef<number>(Date.now());
  const pausedRef = useRef(false);

  const syncNow = useCallback((now: number) => {
    if (pausedRef.current) return;
    const idleElapsed = now - lastInteractionRef.current;
    if (idleElapsed >= IDLE_PAUSE_MS) {
      const activeEnd = lastInteractionRef.current + IDLE_PAUSE_MS;
      if (activeEnd > lastActiveTickRef.current) {
        accumulatedMsRef.current += activeEnd - lastActiveTickRef.current;
      }
      pausedRef.current = true;
    } else {
      accumulatedMsRef.current += Math.max(0, now - lastActiveTickRef.current);
      lastActiveTickRef.current = now;
    }
  }, []);

  useEffect(() => {
    const handleInteraction = () => {
      const now = Date.now();
      if (pausedRef.current) {
        pausedRef.current = false;
        lastActiveTickRef.current = now;
      } else {
        syncNow(now);
      }
      lastInteractionRef.current = now;
    };

    const handleVisibilityChange = () => {
      const now = Date.now();
      if (document.hidden) {
        syncNow(now);
        pausedRef.current = true;
      } else {
        pausedRef.current = false;
        lastActiveTickRef.current = now;
        lastInteractionRef.current = now;
      }
    };

    const intervalId = window.setInterval(() => {
      syncNow(Date.now());
    }, 5000);

    window.addEventListener('pointerdown', handleInteraction, { passive: true });
    window.addEventListener('keydown', handleInteraction, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [syncNow]);

  const reset = useCallback(() => {
    const now = Date.now();
    accumulatedMsRef.current = 0;
    lastActiveTickRef.current = now;
    lastInteractionRef.current = now;
    pausedRef.current = false;
  }, []);

  const getDurationSec = useCallback((): number => {
    syncNow(Date.now());
    return Math.max(1, Math.round(accumulatedMsRef.current / 1000));
  }, [syncNow]);

  return { reset, getDurationSec };
}
