export type SoundscapeId = "bells" | "rain" | "calm432";

export const SOUNDSCAPES: { id: SoundscapeId; label: string; sub: string }[] = [
  { id: "bells", label: "Temple Bells", sub: "Tanpura drone & brass singing bowls" },
  { id: "rain", label: "Courtyard Rain", sub: "Soft monsoon rain & distant chimes" },
  { id: "calm432", label: "432 Hz Pad", sub: "Warm harmonic meditation wash" },
];

/**
 * 100% copyright-free live Web Audio soundscape generator (works offline with zero MP3 assets).
 */
export class TempleSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  get running(): boolean {
    return this.ctx != null;
  }

  async start(mode: SoundscapeId = "bells"): Promise<void> {
    this.stopImmediate();

    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 2.0);
    this.master = master;

    // Shared soft convolution reverb
    const len = Math.floor(ctx.sampleRate * 2.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
      }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    verb.connect(wet);
    wet.connect(master);

    if (mode === "rain") {
      // Filtered brown/pink rain buffer loop
      const rainLen = ctx.sampleRate * 3;
      const rainBuf = ctx.createBuffer(1, rainLen, ctx.sampleRate);
      const out = rainBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < rainLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        out[i] = last * 2.6;
      }
      const src = ctx.createBufferSource();
      src.buffer = rainBuf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 850;
      bp.Q.value = 0.55;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.36;

      src.connect(bp);
      bp.connect(rainGain);
      rainGain.connect(master);
      rainGain.connect(verb);
      src.start();

      // Gentle occasional wind chimes
      const chimes = [523.25, 587.33, 659.25, 783.99, 880.0];
      this.timer = setInterval(() => {
        this.step += 1;
        if (this.step % 2 === 0) {
          this.playBell(chimes[this.step % chimes.length], 0.14, 4.2, verb);
        }
      }, 3600);
      return;
    }

    if (mode === "calm432") {
      // Pure 432Hz-derived warm pad (108, 216, 324, 432 Hz)
      const freqs = [108, 216, 324, 432];
      const padGain = ctx.createGain();
      padGain.gain.value = 0.08;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 540;
      lp.connect(padGain);
      padGain.connect(master);
      padGain.connect(verb);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.value = f;
        osc.detune.value = idx === 1 ? 4 : idx === 2 ? -4 : 0;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.55 : idx === 3 ? 0.2 : 0.35;
        osc.connect(g);
        g.connect(lp);
        osc.start();
      });

      this.timer = setInterval(() => {
        this.step += 1;
        if (this.step % 3 === 0) {
          this.playBell(432, 0.12, 5.0, verb);
        }
      }, 4500);
      return;
    }

    // Default: "bells" — Tanpura drone + pentatonic singing bowls
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.06;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 320;
    filter.Q.value = 4;
    filter.connect(droneGain);
    droneGain.connect(master);
    droneGain.connect(verb);

    [65.41, 98.0, 130.81].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? "triangle" : "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = i === 1 ? 6 : -5;
      osc.connect(filter);
      osc.start();
    });

    const scale = [174.61, 196.0, 220.0, 261.63, 293.66, 349.23];
    const order = [0, 2, 4, 3, 5, 2, 1, 3];
    this.timer = setInterval(() => {
      this.step += 1;
      const idx = order[this.step % order.length];
      this.playBell(scale[idx], 0.25, 5.2, verb);
      if (this.step % 4 === 0) {
        this.playBell(scale[(idx + 2) % scale.length] / 2, 0.18, 6.0, verb);
      }
    }, 3600);
    this.playBell(scale[0], 0.22, 5.0, verb);
  }

  private playBell(freq: number, volume: number, decaySec: number, verb: ConvolverNode) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);
    g.connect(this.master);
    g.connect(verb);

    [
      [freq, 1],
      [freq * 2.756, 0.28],
      [freq * 5.4, 0.1],
    ].forEach(([f, a]) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const gg = this.ctx.createGain();
      gg.gain.value = a;
      osc.connect(gg);
      gg.connect(g);
      osc.start(t);
      osc.stop(t + decaySec + 0.2);
    });
  }

  stop(): void {
    if (!this.ctx) return;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const ctx = this.ctx;
    try {
      this.master?.gain.cancelScheduledValues(ctx.currentTime);
      this.master?.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.0);
    } catch {
      // ignore gain errors
    }
    setTimeout(() => void ctx.close().catch(() => {}), 1200);
    this.ctx = null;
    this.master = null;
  }

  private stopImmediate(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
    }
  }
}

export function playTempleChime(): void {
  try {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    g.connect(ctx.destination);

    [432, 864].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const gg = ctx.createGain();
      gg.gain.value = idx === 0 ? 1 : 0.3;
      osc.connect(gg);
      gg.connect(g);
      osc.start(t);
      osc.stop(t + 2.5);
    });
    setTimeout(() => void ctx.close().catch(() => {}), 2600);
  } catch {
    // ignore audio errors
  }
}

export function speakCoachCue(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.86;
    utter.pitch = 0.94;
    utter.volume = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find(
        (v) =>
          v.lang.startsWith("en") &&
          /natural|samantha|google|aria|serena|calm/i.test(v.name),
      ) ?? voices.find((v) => v.lang.startsWith("en"));
    if (preferred) utter.voice = preferred;

    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}

export function stopCoachSpeech(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech errors
  }
}
