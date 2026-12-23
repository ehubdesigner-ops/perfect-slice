/**
 * Zero-dependency procedural Web Audio SFX engine for juicy slicing feedback.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playSlice(category: 'fruit' | 'vegetable' | 'wood' | 'metal' | 'other' = 'fruit') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crisp filtered noise swoosh
    const bufLen = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq =
      category === 'metal' ? 2800 : category === 'wood' ? 1100 : 1850;
    filter.frequency.setValueAtTime(baseFreq * 1.4, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.14);
    filter.Q.value = category === 'metal' ? 4.5 : 1.8;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Material impact body pop
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    if (category === 'metal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1280, now + 0.02);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.28);
      oGain.gain.setValueAtTime(0.14, now + 0.02);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    } else if (category === 'wood') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now + 0.02);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
      oGain.gain.setValueAtTime(0.2, now + 0.02);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else {
      // Juicy crisp fruit/veg snap
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now + 0.025);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
      oGain.gain.setValueAtTime(0.16, now + 0.025);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    }
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.32);
  }

  public playSuccess(perfect: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = perfect ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = perfect ? 'triangle' : 'sine';
      const t0 = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  }

  public playFail() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [330, 277.18, 220];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const t0 = now + i * 0.1;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    });
  }

  public playHint() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.1, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }
}

export const soundEngine = new SoundEngine();
