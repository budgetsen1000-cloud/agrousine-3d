// Lightweight Web Audio API sound effects (zero external assets)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playBuy() {
    this.playTone(260, 0.09, 'triangle', 0.07, 0);
    this.playTone(340, 0.1, 'triangle', 0.06, 0.05);
  }

  playSell() {
    this.playTone(587.33, 0.1, 'sine', 0.08, 0);
    this.playTone(880, 0.16, 'sine', 0.09, 0.07);
  }

  playUpgrade() {
    this.playTone(440, 0.1, 'triangle', 0.08, 0);
    this.playTone(554.37, 0.1, 'triangle', 0.08, 0.07);
    this.playTone(659.25, 0.18, 'triangle', 0.09, 0.14);
  }

  playError() {
    this.playTone(170, 0.15, 'sawtooth', 0.05, 0);
  }
}

export const soundEngine = new SoundEngine();
