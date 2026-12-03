export type SoundscapeId = "bells" | "rain" | "calm432";
export type VoiceMode = "custom-or-tts" | "custom-only" | "off";

export const SOUNDSCAPES: { id: SoundscapeId; label: string; sub: string }[] = [
  { id: "bells", label: "Temple Bells", sub: "Warm tanpura drone & brass singing bowls" },
  { id: "rain", label: "Courtyard Rain", sub: "Soft monsoon rain & distant temple chimes" },
  { id: "calm432", label: "432 Hz Pad", sub: "Deep harmonic resonance for stillness" },
];

const DB_NAME = "welllapse_temple_voices_v1";
const STORE_NAME = "clips";

function openVoiceDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Voice DB failed"));
  });
}

export type StoredVoiceClipMeta = {
  key: string;
  name: string;
  mime: string;
};

type StoredVoiceRow = StoredVoiceClipMeta & {
  blob: Blob;
};

export async function saveCustomVoiceClip(key: string, file: File): Promise<StoredVoiceClipMeta> {
  const db = await openVoiceDB();
  const row: StoredVoiceRow = {
    key,
    name: file.name,
    mime: file.type || "audio/mpeg",
    blob: file,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Save voice failed"));
  });
  db.close();
  return { key: row.key, name: row.name, mime: row.mime };
}

export async function listCustomVoiceClips(): Promise<Record<string, StoredVoiceClipMeta>> {
  try {
    const db = await openVoiceDB();
    const rows = await new Promise<StoredVoiceRow[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredVoiceRow[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const out: Record<string, StoredVoiceClipMeta> = {};
    for (const r of rows) {
      out[r.key] = { key: r.key, name: r.name, mime: r.mime };
    }
    return out;
  } catch {
    return {};
  }
}

export async function removeCustomVoiceClip(key: string): Promise<void> {
  const db = await openVoiceDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Delete voice failed"));
  });
  db.close();
}

async function getCustomVoiceBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openVoiceDB();
    const row = await new Promise<StoredVoiceRow | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as StoredVoiceRow | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return row?.blob ?? null;
  } catch {
    return null;
  }
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

export function stopCustomAudio(): void {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

async function tryPlayAudioSource(
  src: string,
  revokeAfter: boolean,
  onDuck?: (ducked: boolean) => void
): Promise<boolean> {
  stopCustomAudio();
  return new Promise((resolve) => {
    const audio = new Audio(src);
    audio.volume = 0.96;
    activeAudioEl = audio;
    if (revokeAfter) activeObjectUrl = src;

    const cleanup = () => {
      onDuck?.(false);
      if (activeAudioEl === audio) activeAudioEl = null;
      if (revokeAfter && activeObjectUrl === src) {
        URL.revokeObjectURL(src);
        activeObjectUrl = null;
      }
    };

    audio.onended = cleanup;
    audio.onerror = () => {
      cleanup();
      resolve(false);
    };

    onDuck?.(true);
    audio
      .play()
      .then(() => resolve(true))
      .catch(() => {
        cleanup();
        resolve(false);
      });
  });
}

/**
 * Plays your realistic custom recorded voice (either imported in-app or placed in public/audio/temple/<key>.mp3).
 * Falls back cleanly to browser TTS when mode === "custom-or-tts".
 */
export async function playVoiceCue(
  key: string,
  fallbackText: string,
  mode: VoiceMode,
  onDuck?: (ducked: boolean) => void
): Promise<"custom" | "tts" | "none"> {
  if (mode === "off") return "none";

  stopCoachSpeech();
  stopCustomAudio();

  // 1. Check user-imported realistic voice recording in IndexedDB (exact pose clip or session fallback)
  const exactBlob = await getCustomVoiceBlob(key);
  if (exactBlob) {
    const ok = await tryPlayAudioSource(URL.createObjectURL(exactBlob), true, onDuck);
    if (ok) return "custom";
  }

  // 2. Check bundled realistic static file in /audio/temple/<key>.mp3
  try {
    const res = await fetch(`/audio/temple/${encodeURIComponent(key)}.mp3`, { method: "HEAD" });
    if (res.ok) {
      const ok = await tryPlayAudioSource(
        `/audio/temple/${encodeURIComponent(key)}.mp3`,
        false,
        onDuck
      );
      if (ok) return "custom";
    }
  } catch {
    // ignore missing static mp3
  }

  if (mode === "custom-only") {
    return "none";
  }

  // 3. Fallback to system SpeechSynthesis only if allowed
  speakCoachCue(fallbackText, onDuck);
  return "tts";
}

export async function playSessionVoiceTrack(
  trackKey: "session-meditation" | "session-yoga",
  onDuck?: (ducked: boolean) => void
): Promise<boolean> {
  const blob = await getCustomVoiceBlob(trackKey);
  if (blob) {
    return tryPlayAudioSource(URL.createObjectURL(blob), true, onDuck);
  }
  try {
    const res = await fetch(`/audio/temple/${trackKey}.mp3`, { method: "HEAD" });
    if (res.ok) {
      return tryPlayAudioSource(`/audio/temple/${trackKey}.mp3`, false, onDuck);
    }
  } catch {
    // ignore missing static track
  }
  return false;
}

/**
 * 100% copyright-free live Web Audio soundscape generator (offline-safe).
 */
export class TempleSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  get running(): boolean {
    return this.ctx != null;
  }

  setDucked(ducked: boolean): void {
    if (!this.ctx || !this.master) return;
    try {
      const target = ducked ? 0.08 : 0.24;
      this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
    } catch {
      // ignore gain transition errors
    }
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

    // Shared sanctuary acoustic reverb tail
    const len = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8;
      }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    verb.connect(wet);
    wet.connect(master);

    if (mode === "rain") {
      const rainLen = ctx.sampleRate * 3;
      const rainBuf = ctx.createBuffer(1, rainLen, ctx.sampleRate);
      const out = rainBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < rainLen; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.035 * white) / 1.035;
        out[i] = last * 2.4;
      }
      const src = ctx.createBufferSource();
      src.buffer = rainBuf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 780;
      bp.Q.value = 0.5;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.34;

      src.connect(bp);
      bp.connect(rainGain);
      rainGain.connect(master);
      rainGain.connect(verb);
      src.start();

      const chimes = [432.0, 523.25, 648.0];
      this.timer = setInterval(() => {
        this.step += 1;
        if (this.step % 2 === 0) {
          this.playBell(chimes[this.step % chimes.length], 0.12, 4.6, verb);
        }
      }, 4200);
      return;
    }

    if (mode === "calm432") {
      const freqs = [108, 162, 216, 324];
      const padGain = ctx.createGain();
      padGain.gain.value = 0.085;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 480;
      lp.connect(padGain);
      padGain.connect(master);
      padGain.connect(verb);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = f;
        osc.detune.value = idx === 1 ? 3 : idx === 2 ? -3 : 0;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.52 : 0.26;
        osc.connect(g);
        g.connect(lp);
        osc.start();
      });

      this.timer = setInterval(() => {
        this.step += 1;
        if (this.step % 3 === 0) {
          this.playBell(432, 0.11, 5.2, verb);
        }
      }, 4800);
      return;
    }

    // Default "bells": Tanpura fifth drone + deep warm singing bowls
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.06;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 280;
    filter.Q.value = 3.2;
    filter.connect(droneGain);
    droneGain.connect(master);
    droneGain.connect(verb);

    [65.41, 98.0, 130.81].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? "triangle" : "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = i === 1 ? 5 : -4;
      osc.connect(filter);
      osc.start();
    });

    const scale = [174.61, 196.0, 220.0, 261.63, 293.66, 349.23];
    const order = [0, 2, 4, 3, 5, 2, 1, 3];
    this.timer = setInterval(() => {
      this.step += 1;
      const idx = order[this.step % order.length];
      this.playBell(scale[idx], 0.22, 5.5, verb);
      if (this.step % 4 === 0) {
        this.playBell(scale[(idx + 2) % scale.length] / 2, 0.16, 6.2, verb);
      }
    }, 3900);
    this.playBell(scale[0], 0.2, 5.0, verb);
  }

  private playBell(freq: number, volume: number, decaySec: number, verb: ConvolverNode) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);
    g.connect(this.master);
    g.connect(verb);

    [
      [freq, 1],
      [freq * 2.756, 0.22],
      [freq * 5.4, 0.07],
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
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    g.connect(ctx.destination);

    [432, 864].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const gg = ctx.createGain();
      gg.gain.value = idx === 0 ? 1 : 0.28;
      osc.connect(gg);
      gg.connect(g);
      osc.start(t);
      osc.stop(t + 2.7);
    });
    setTimeout(() => void ctx.close().catch(() => {}), 2800);
  } catch {
    // ignore audio errors
  }
}

export function speakCoachCue(text: string, onDuck?: (ducked: boolean) => void): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.85;
    utter.pitch = 0.92;
    utter.volume = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find(
        (v) =>
          v.lang.startsWith("en") &&
          /natural|samantha|google|aria|serena|calm/i.test(v.name)
      ) ?? voices.find((v) => v.lang.startsWith("en"));
    if (preferred) utter.voice = preferred;

    onDuck?.(true);
    utter.onend = () => onDuck?.(false);
    utter.onerror = () => onDuck?.(false);
    window.speechSynthesis.speak(utter);
  } catch {
    onDuck?.(false);
  }
}

export function stopCoachSpeech(): void {
  stopCustomAudio();
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech errors
  }
}
