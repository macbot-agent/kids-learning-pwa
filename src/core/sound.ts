const MUTE_STORAGE_KEY = 'learning_app.muted.v1';

class SoundFeedback {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      } catch {
        this.muted = false;
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
    }
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playTap();
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private vibrate(pattern: number | number[]): void {
    if (this.muted || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported vibration
      }
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delaySec = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playTap(): void {
    this.playTone(520, 0.07, 'sine', 0.055);
    this.vibrate(10);
  }

  playPlace(): void {
    this.playTone(440, 0.08, 'triangle', 0.06);
    this.playTone(620, 0.07, 'sine', 0.04, 0.04);
    this.vibrate(14);
  }

  playWeigh(balanced: boolean): void {
    if (balanced) {
      this.playTone(440, 0.14, 'sine', 0.06);
      this.playTone(554.37, 0.16, 'sine', 0.05, 0.09);
    } else {
      this.playTone(392, 0.14, 'triangle', 0.06);
      this.playTone(330, 0.18, 'triangle', 0.055, 0.1);
    }
    this.vibrate(20);
  }

  playSuccess(): void {
    this.playTone(523.25, 0.14, 'sine', 0.07, 0);
    this.playTone(659.25, 0.14, 'sine', 0.07, 0.1);
    this.playTone(783.99, 0.24, 'sine', 0.08, 0.2);
    this.vibrate([18, 40, 26]);
  }

  playGentleNotice(): void {
    this.playTone(350, 0.14, 'sine', 0.055, 0);
    this.playTone(311, 0.18, 'sine', 0.05, 0.11);
    this.vibrate(16);
  }

  playStoneTake(): void {
    this.playTone(380, 0.07, 'triangle', 0.06);
    this.playTone(490, 0.07, 'sine', 0.045, 0.035);
    this.vibrate(12);
  }
}

export const soundFeedback = new SoundFeedback();
