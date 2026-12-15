class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;

  constructor() {
    if (typeof window !== "undefined") {
      const markUnlocked = () => {
        this.unlocked = true;
      };
      window.addEventListener("pointerdown", markUnlocked, { once: true, passive: true });
      window.addEventListener("keydown", markUnlocked, { once: true, passive: true });
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const hasActivation =
      this.unlocked ||
      (typeof navigator !== "undefined" &&
        "userActivation" in navigator &&
        (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation
          ?.hasBeenActive);
    if (!hasActivation) return null;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx && this.ctx.state === "running" ? this.ctx : null;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = "sine",
    gainValue = 0.05,
    delaySec = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // ignore audio scheduling failures
    }
  }

  playOrder(enabled: boolean) {
    if (!enabled) return;
    this.playTone(540, 0.07, "triangle", 0.045);
  }

  playWin(enabled: boolean) {
    if (!enabled) return;
    this.playTone(587.33, 0.11, "sine", 0.06, 0);
    this.playTone(880, 0.18, "sine", 0.065, 0.08);
  }

  playLoss(enabled: boolean) {
    if (!enabled) return;
    this.playTone(320, 0.12, "triangle", 0.05, 0);
    this.playTone(220, 0.16, "triangle", 0.045, 0.09);
  }
}

export const soundEngine = new SoundEngine();
