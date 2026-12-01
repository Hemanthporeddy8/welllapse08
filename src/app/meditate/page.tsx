"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/client";
import { dayLabel, dayOf, shiftDay, todayKey } from "@/lib/days";
import type { Session } from "@/db/schema";
import type { PoseName } from "@/components/TempleScene";

type SceneProps = { pose: PoseName };

const TempleScene = dynamic<SceneProps>(() => import("@/components/TempleScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-night">
      <span className="label !text-paper/60 animate-pulse">Lighting the lanterns…</span>
    </div>
  ),
});

const POSES: { id: PoseName; label: string; sanskrit: string; line: string }[] = [
  { id: "lotus", label: "Lotus", sanskrit: "Padmasana", line: "Seated, spine long, hands open — the morning sit." },
  { id: "tree", label: "Tree", sanskrit: "Vrksasana", line: "One foot, one breath, no hurry to wobble." },
  { id: "warrior", label: "Warrior", sanskrit: "Virabhadrasana", line: "Low stance, arms wide, gaze past the front hand." },
  { id: "child", label: "Child", sanskrit: "Balasana", line: "Fold down, forehead to the mat, let the day go." },
];

const SCALE = [174.61, 196.0, 220.0, 261.63, 293.66, 349.23];

/** Live-synthesised calm music: filtered drone + pentatonic bells through a generated reverb. */
class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  get running() {
    return this.ctx != null;
  }

  async start() {
    if (this.ctx) return;
    const Ctor: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 2.5);
    this.master = master;

    // generated impulse response
    const len = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.4;
      }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    verb.connect(wet);
    wet.connect(master);

    // drone
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.055;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300;
    filter.Q.value = 5;
    filter.connect(droneGain);
    droneGain.connect(master);
    droneGain.connect(verb);

    [55, 82.41, 110].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? "triangle" : "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = i === 1 ? 7 : -5;
      osc.connect(filter);
      osc.start();
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const bell = (freq: number) => {
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
      g.connect(this.master);
      g.connect(verb);
      [
        [freq, 1],
        [freq * 2.76, 0.32],
        [freq * 5.4, 0.12],
      ].forEach(([f, a]) => {
        const o = this.ctx!.createOscillator();
        o.type = "sine";
        o.frequency.value = f;
        const gg = this.ctx!.createGain();
        gg.gain.value = a;
        o.connect(gg);
        gg.connect(g);
        o.start(t);
        o.stop(t + 6);
      });
    };

    this.interval = setInterval(() => {
      this.step += 1;
      const idx = [0, 2, 4, 3, 5, 2, 1, 3][this.step % 8];
      bell(SCALE[idx]);
      if (this.step % 4 === 0) bell(SCALE[(idx + 2) % SCALE.length] / 2);
    }, 3400);
    bell(SCALE[0]);
  }

  stop() {
    if (!this.ctx) return;
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    const ctx = this.ctx;
    this.master?.gain.cancelScheduledValues(ctx.currentTime);
    this.master?.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
    setTimeout(() => void ctx.close().catch(() => {}), 1500);
    this.ctx = null;
    this.master = null;
  }
}

export default function MeditatePage() {
  const [pose, setPose] = useState<PoseName>("lotus");
  const [autoFlow, setAutoFlow] = useState(true);
  const [music, setMusic] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [remaining, setRemaining] = useState(600);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const ambient = useRef<Ambient | null>(null);
  const t = todayKey();

  useEffect(() => {
    api.sessions().then((r) => setSessions(r.items)).catch(() => setErr("The temple log is unreachable."));
    return () => {
      ambient.current?.stop();
      ambient.current = null;
    };
  }, []);

  useEffect(() => {
    setRemaining(minutes * 60);
  }, [minutes]);

  useEffect(() => {
    if (!autoFlow) return;
    const id = setInterval(() => {
      setPose((p) => {
        const i = POSES.findIndex((x) => x.id === p);
        return POSES[(i + 1) % POSES.length].id;
      });
    }, 14000);
    return () => clearInterval(id);
  }, [autoFlow]);

  const logSit = useCallback(
    async (mins: number, how: string) => {
      try {
        const res = await api.addSession({
          kind: "meditation",
          minutes: mins,
          pose,
          note: how,
        });
        setSessions((s) => [res.item, ...s]);
        setNote(`Sit logged — ${mins} minutes in ${POSES.find((p) => p.id === pose)?.label}.`);
      } catch {
        setErr("Could not write to the temple log.");
      }
    },
    [pose],
  );

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && remaining === 0) {
      setRunning(false);
      void logSit(minutes, "Completed full session.");
    }
  }, [remaining, running, minutes, logSit]);

  async function toggleMusic() {
    if (music) {
      ambient.current?.stop();
      ambient.current = null;
      setMusic(false);
      return;
    }
    const a = ambient.current ?? new Ambient();
    ambient.current = a;
    await a.start();
    setMusic(true);
  }

  const todaySits = sessions.filter((s) => dayOf(s.doneAt) === t);
  const minutesToday = todaySits.reduce((s, x) => s + x.minutes, 0);
  const streak = (() => {
    let n = 0;
    let cursor = t;
    for (let i = 0; i < 60; i++) {
      if (sessions.some((s) => dayOf(s.doneAt) === cursor)) {
        n += 1;
        cursor = shiftDay(cursor, -1);
      } else break;
    }
    return n;
  })();

  const active = POSES.find((p) => p.id === pose)!;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <main className="min-h-screen bg-night pb-28 text-paper">
      {/* night header */}
      <section className="relative grain overflow-hidden border-b border-white/10">
        <img
          src="/images/temple-night.jpg"
          alt="A stone temple courtyard at night"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-night/85 via-night/55 to-night" />
        <div className="relative mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-8 px-6 pt-16 pb-14 md:px-10">
          <div>
            <p className="label !text-paper/60">Section 05 — Temple</p>
            <h1 className="mt-3 text-[clamp(2.6rem,8vw,6rem)] leading-[0.86] font-black tracking-[-0.05em] uppercase">
              Meditate
              <br />
              <span className="text-vermilion">with us</span>
            </h1>
            <p className="mt-5 max-w-[44ch] font-serif text-[clamp(1.1rem,2.1vw,1.5rem)] leading-snug text-paper/85 italic">
              A lantern-lit courtyard, a figure moving slowly through four poses, and
              music synthesised live — drone, bell, and rain-dark reverb.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-px bg-white/20">
            <NightStat label="Streak" value={String(streak)} unit="days" />
            <NightStat label="Today" value={String(minutesToday)} unit="min" />
            <NightStat label="Sits" value={String(sessions.length)} unit="total" />
          </div>
        </div>
      </section>

      {/* the scene */}
      <section className="relative">
        <div className="relative h-[68vh] min-h-[440px] w-full">
          <TempleScene pose={pose} />

          {/* pose selector */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 md:p-6">
            <div className="flex justify-end">
              <div className="pointer-events-auto border border-white/15 bg-night/70 px-5 py-4 backdrop-blur-sm">
                <p className="label !text-paper/55">Session</p>
                <p className="num mt-1 text-[clamp(2.4rem,6vw,3.6rem)] leading-none text-paper">
                  {mm}:{ss}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[5, 10, 20].map((m) => (
                    <button
                      key={m}
                      onClick={() => setMinutes(m)}
                      className={`px-2.5 py-1.5 font-mono text-[12px] transition-colors ${
                        minutes === m
                          ? "bg-vermilion text-white"
                          : "border border-white/25 text-paper/80 hover:bg-white/10"
                      }`}
                    >
                      {m}′
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => setRunning((r) => !r)}
                    className="flex-1 bg-paper px-4 py-2.5 text-[12px] font-bold tracking-[0.14em] text-ink uppercase"
                  >
                    {running ? "Pause" : remaining === minutes * 60 ? "Begin" : "Resume"}
                  </button>
                  <button
                    onClick={() => {
                      setRunning(false);
                      setRemaining(minutes * 60);
                    }}
                    className="border border-white/30 px-3 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase hover:bg-white/10"
                  >
                    Reset
                  </button>
                </div>
                {remaining === 0 && (
                  <button
                    onClick={() => {
                      setRemaining(minutes * 60);
                      void logSit(minutes, "Completed full session.");
                    }}
                    className="mt-2 w-full bg-teal px-4 py-2.5 text-[12px] font-bold tracking-[0.14em] text-white uppercase"
                  >
                    Log this sit
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="pointer-events-auto flex flex-wrap gap-2">
                {POSES.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setPose(p.id);
                      setAutoFlow(false);
                    }}
                    className={`px-4 py-2.5 text-left transition-colors ${
                      pose === p.id
                        ? "bg-vermilion text-white"
                        : "border border-white/25 bg-night/60 text-paper/85 hover:bg-white/10"
                    }`}
                  >
                    <span className="block text-[13px] font-bold tracking-[0.1em] uppercase">
                      {p.label}
                    </span>
                    <span className="block font-mono text-[10px] tracking-[0.14em] opacity-75">
                      {p.sanskrit}
                    </span>
                  </button>
                ))}
                <button
                  onClick={() => setAutoFlow((a) => !a)}
                  className={`px-4 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase transition-colors ${
                    autoFlow ? "bg-teal text-white" : "border border-white/25 bg-night/60 text-paper/85"
                  }`}
                >
                  Auto flow {autoFlow ? "on" : "off"}
                </button>
              </div>

              <div className="pointer-events-auto flex gap-2">
                <button
                  onClick={() => void toggleMusic()}
                  className={`px-5 py-3 text-[12px] font-bold tracking-[0.14em] uppercase transition-colors ${
                    music ? "bg-paper text-ink" : "border border-white/30 text-paper hover:bg-white/10"
                  }`}
                >
                  {music ? "◼ Calm music on" : "▶ Calm music"}
                </button>
                <button
                  onClick={() => {
                    if (running) setRunning(false);
                    void logSit(Math.max(1, Math.round((minutes * 60 - remaining) / 60)) || 1, "Short sit.");
                    setRemaining(minutes * 60);
                  }}
                  className="border border-white/30 px-5 py-3 text-[12px] font-bold tracking-[0.14em] uppercase hover:bg-white/10"
                >
                  Log now
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* pose caption strip */}
        <div className="border-y border-white/10 bg-night-2">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-baseline gap-x-6 gap-y-2 px-6 py-4 md:px-10">
            <motion.span
              key={pose}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-[15px] font-black tracking-[0.14em] text-vermilion uppercase"
            >
              {active.label}
            </motion.span>
            <span className="font-mono text-[12px] tracking-[0.16em] text-paper/55 uppercase">
              {active.sanskrit}
            </span>
            <span className="font-serif text-[clamp(1rem,2vw,1.35rem)] text-paper/80 italic">
              {active.line}
            </span>
            {autoFlow && (
              <span className="label ml-auto !text-paper/45">flowing every 14 s</span>
            )}
          </div>
        </div>
      </section>

      {/* log */}
      <section className="mx-auto max-w-[1600px] px-6 py-14 md:px-10">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="label !text-paper/55">5.1 — The practice</p>
            <h2 className="mt-3 text-[clamp(1.7rem,4vw,2.8rem)] leading-none font-black tracking-[-0.04em] uppercase">
              Ten minutes,
              <br />
              before the noise
            </h2>
            <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-paper/70">
              The scene runs entirely in your browser — no streaming, no account. Pick a
              pose, let the figure settle into it, and start the clock. When the clock
              ends the sit is written to the temple log and counted toward tomorrow&apos;s
              streak.
            </p>
            <ul className="mt-6 space-y-2">
              {POSES.map((p) => (
                <li key={p.id} className="flex items-baseline gap-3 border-b border-white/10 pb-2">
                  <span className="label !text-vermilion w-20 shrink-0">{p.sanskrit.slice(0, 4)}</span>
                  <span className="text-[14px] font-semibold">{p.label}</span>
                  <span className="ml-auto font-mono text-[12px] text-paper/50">
                    {pose === p.id ? "on screen" : "available"}
                  </span>
                </li>
              ))}
            </ul>
            {(note || err) && (
              <p
                className={`mt-5 border-l-2 px-3 py-2 text-[14px] ${
                  err ? "border-vermilion text-vermilion" : "border-teal text-teal"
                }`}
              >
                {err ?? note}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between border-b-2 border-white/70 pb-2">
              <p className="label !text-paper/55">5.2 — Sit log</p>
              <p className="label !text-paper/55">{sessions.length} entries</p>
            </div>
            <ul className="divide-y divide-white/10">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-baseline gap-4 py-3.5">
                  <span className="label !text-paper/50 w-20 shrink-0">{dayLabel(dayOf(s.doneAt))}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold capitalize">
                      {s.kind}
                      {s.pose ? ` · ${s.pose}` : ""}
                    </span>
                    <span className="label block !text-paper/45 normal-case tracking-normal">
                      {s.note ?? "—"}
                    </span>
                  </span>
                  <span className="num text-[20px] text-paper">
                    {s.minutes}
                    <span className="label ml-1 !text-paper/50">min</span>
                  </span>
                </li>
              ))}
              {sessions.length === 0 && (
                <li className="py-6 font-serif text-lg text-paper/60 italic">
                  No sits recorded yet — the first one starts the streak.
                </li>
              )}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}

function NightStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-night/85 px-4 py-3 backdrop-blur-sm">
      <p className="label !text-paper/55">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="num text-[clamp(1.5rem,3vw,2.2rem)] text-paper">{value}</span>
        <span className="label !text-paper/55">{unit}</span>
      </p>
    </div>
  );
}
