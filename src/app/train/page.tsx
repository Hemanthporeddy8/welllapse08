"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/client";
import { dayOf, todayKey } from "@/lib/days";
import type { Activity, Checkin } from "@/db/schema";
import ExerciseFigure from "@/components/ExerciseFigure";

const CARDIO = [
  { name: "Jumping Jacks", kind: "jumping-jacks", met: 8.0, cue: "Arms overhead, land on soft knees." },
  { name: "Burpees", kind: "burpee", met: 9.5, cue: "Chest to floor, drive the hips open." },
  { name: "Mountain Climbers", kind: "mountain-climbers", met: 8.0, cue: "Hips low, knees driving to the chest." },
  { name: "High Knees", kind: "high-knees", met: 8.5, cue: "Tall spine, quick ground contact." },
  { name: "Jump Rope", kind: "jump-rope", met: 11.0, cue: "Wraps from the wrists, not the shoulders." },
  { name: "Squat Jumps", kind: "squat-jumps", met: 9.0, cue: "Sit back, explode, absorb quietly." },
] as const;

const LIFTS = [
  { name: "Back Squat", kind: "squat", met: 5.5, sets: 4, reps: 6, kg: 80 },
  { name: "Deadlift", kind: "deadlift", met: 6.0, sets: 3, reps: 5, kg: 100 },
  { name: "Bench Press", kind: "bench-press", met: 5.0, sets: 4, reps: 8, kg: 60 },
  { name: "Bent-Over Row", kind: "row", met: 5.0, sets: 3, reps: 10, kg: 50 },
  { name: "Overhead Press", kind: "bench-press", met: 5.5, sets: 3, reps: 8, kg: 40 },
  { name: "Plank", kind: "plank", met: 3.0, sets: 3, reps: 1, kg: 0 },
] as const;

const ROUTE =
  "M12 96 C 44 84, 52 44, 88 46 C 124 48, 128 92, 164 92 C 200 92, 214 52, 250 60 C 286 68, 284 116, 320 112 C 352 108, 366 74, 396 82";

export default function TrainPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [weight, setWeight] = useState(75);
  const t = todayKey();

  // walk tracker
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cadence, setCadence] = useState(112);
  const [logging, setLogging] = useState(false);

  // cardio
  const [durations, setDurations] = useState<Record<string, number>>(() =>
    Object.fromEntries(CARDIO.map((c) => [c.name, 10])),
  );

  // strength
  const [lifts, setLifts] = useState<Record<string, { sets: number; reps: number; kg: number }>>(
    () => Object.fromEntries(LIFTS.map((l) => [l.name, { sets: l.sets, reps: l.reps, kg: l.kg }])),
  );
  const [session, setSession] = useState<string[]>([]);
  const [sessionMin, setSessionMin] = useState(45);

  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    Promise.all([api.activities(), api.checkins()])
      .then(([a, c]) => {
        setActivities(a.items);
        const latest = c.items.find((x) => x.weightKg);
        if (latest) setWeight(Number(latest.weightKg));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!running) {
      if (tick.current) clearInterval(tick.current);
      return;
    }
    tick.current = setInterval(() => setElapsed((e) => e + 0.25), 250);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [running]);

  const steps = Math.floor((elapsed / 60) * cadence);
  const km = (steps * 0.762) / 1000;
  const walkMet = cadence < 100 ? 2.8 : cadence < 118 ? 3.3 : 4.0;
  const walkKcal = walkMet * weight * (elapsed / 3600);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  async function logWalk() {
    if (steps < 10) return;
    setLogging(true);
    try {
      const res = await api.addActivity({
        kind: "walk",
        name: "Walk",
        kcal: Math.round(walkKcal),
        durationMin: Math.round(elapsed / 60),
        steps,
        detail: `${km.toFixed(2)} km @ ${cadence} spm`,
      });
      setActivities((a) => [res.item, ...a]);
      setRunning(false);
      setElapsed(0);
    } finally {
      setLogging(false);
    }
  }

  async function logCardio(name: string, met: number, minutes: number) {
    const kcal = Math.round(met * weight * (minutes / 60));
    const res = await api.addActivity({
      kind: "cardio",
      name,
      kcal,
      durationMin: minutes,
      steps: 0,
      detail: `MET ${met.toFixed(1)} · ${minutes} min`,
    });
    setActivities((a) => [res.item, ...a]);
  }

  const sessionRows = useMemo(
    () =>
      session.map((name) => {
        const l = LIFTS.find((x) => x.name === name)!;
        const v = lifts[name];
        const volume = l.name === "Plank" ? 0 : v.sets * v.reps * v.kg;
        return { name, kind: l.kind, volume, ...v };
      }),
    [session, lifts],
  );
  const totalVolume = sessionRows.reduce((s, r) => s + r.volume, 0);
  const sessionKcal = Math.round(4.6 * weight * (sessionMin / 60));

  async function logSession() {
    if (sessionRows.length === 0) return;
    const detail = sessionRows
      .map((r) =>
        r.volume > 0
          ? `${r.name} ${r.sets}×${r.reps} @ ${r.kg}kg`
          : `${r.name} ${r.sets}×${r.reps} min-hold`,
      )
      .join(" · ");
    const res = await api.addActivity({
      kind: "strength",
      name: "Weight training",
      kcal: sessionKcal,
      durationMin: sessionMin,
      steps: 0,
      detail: `${detail} · ${totalVolume.toLocaleString()} kg volume`,
    });
    setActivities((a) => [res.item, ...a]);
    setSession([]);
  }

  const todayLog = activities.filter((a) => dayOf(a.doneAt) === t);
  const todayKcal = todayLog.reduce((s, a) => s + a.kcal, 0);

  return (
    <main className="pb-28">
      {/* header band */}
      <section className="relative grain overflow-hidden border-b border-ink/20 bg-ink">
        <img
          src="/images/plates.jpg"
          alt="Chalked barbell plates"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
          style={{ objectPosition: "60% 55%" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/70 to-ink/25" />
        <div className="relative mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-8 px-6 pt-16 pb-12 md:px-10">
          <div>
            <p className="label !text-paper/70">Section 04 — Train</p>
            <h1 className="mt-3 text-[clamp(2.8rem,9vw,6.5rem)] leading-[0.85] font-black tracking-[-0.05em] text-paper uppercase">
              Move,
              <br />
              <span className="text-vermilion">then log it</span>
            </h1>
          </div>
          <div className="grid grid-cols-3 gap-px bg-paper/25">
            <HeadStat label="Burned today" value={todayKcal.toLocaleString()} unit="kcal" />
            <HeadStat label="Sessions" value={String(todayLog.length)} unit="logged" />
            <HeadStat label="Body mass" value={weight.toFixed(1)} unit="kg" />
          </div>
        </div>
      </section>

      {/* walking tracker */}
      <section className="mx-auto max-w-[1600px] px-6 py-14 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
          <div>
            <p className="label">4.1 — Walking tracker</p>
            <h2 className="mt-2 text-[clamp(1.8rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
              Cadence to calories
            </h2>
          </div>
          <p className="label max-w-[36ch] text-right">
            kcal = MET × {weight.toFixed(0)} kg × hours · 0.762 m per stride
          </p>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="border border-ink/25 bg-white/40 p-6">
            <div className="flex flex-wrap items-end gap-8">
              <Readout label="Elapsed" value={fmt(elapsed)} big />
              <Readout label="Steps" value={steps.toLocaleString()} />
              <Readout label="Distance" value={km.toFixed(2)} unit="km" />
              <Readout
                label="Burned"
                value={Math.round(walkKcal).toString()}
                unit="kcal"
                accent="#e03c1f"
              />
            </div>

            <div className="mt-6">
              <div className="flex items-baseline justify-between">
                <span className="label">Cadence</span>
                <span className="font-mono text-[13px]">{cadence} spm · {walkMet.toFixed(1)} MET</span>
              </div>
              <input
                type="range"
                min={80}
                max={150}
                value={cadence}
                onChange={(e) => setCadence(Number(e.target.value))}
                className="mt-2 w-full accent-[#e03c1f]"
                aria-label="Cadence, steps per minute"
              />
            </div>

            <div className="mt-6 overflow-hidden border border-ink/15 bg-paper">
              <svg viewBox="0 0 410 150" className="block w-full" role="img" aria-label="Route trace">
                <path d={ROUTE} fill="none" stroke="#17140f" strokeOpacity={0.15} strokeWidth={6} strokeLinecap="round" />
                <motion.path
                  d={ROUTE}
                  fill="none"
                  stroke="#e03c1f"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray="700"
                  animate={{ strokeDashoffset: 700 - Math.min(700, (steps / 6000) * 700) }}
                  transition={{ type: "spring", stiffness: 60, damping: 20 }}
                />
                <circle r={7} fill="#17140f">
                  <animateMotion dur="18s" repeatCount="indefinite" path={ROUTE} />
                </circle>
                <text x={14} y={132} className="label" fill="#5a544a" fontSize="10" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.8">
                  RIVERSIDE LOOP · TARGET 6 000 STEPS
                </text>
              </svg>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={() => setRunning((r) => !r)}
                className={`px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase transition-transform hover:-translate-y-0.5 ${
                  running ? "bg-ink text-paper" : "bg-vermilion text-white"
                }`}
              >
                {running ? "Pause walk" : elapsed > 0 ? "Resume walk" : "Start walk"}
              </button>
              {elapsed > 0 && (
                <>
                  <button
                    onClick={logWalk}
                    disabled={logging || steps < 10}
                    className="border border-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase hover:bg-ink hover:text-paper disabled:opacity-40"
                  >
                    {logging ? "Logging…" : "Log this walk"}
                  </button>
                  <button
                    onClick={() => {
                      setRunning(false);
                      setElapsed(0);
                    }}
                    className="label border border-ink/30 px-4 py-3 hover:bg-ink hover:!text-paper"
                  >
                    Discard
                  </button>
                </>
              )}
            </div>
          </div>

          <div>
            <p className="label">Today&apos;s movement</p>
            <ul className="mt-3 divide-y divide-ink/10">
              {todayLog.map((a) => (
                <li key={a.id} className="flex items-baseline gap-4 py-3">
                  <span className="label w-16 shrink-0">
                    {new Date(a.doneAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span
                    className={`label w-16 shrink-0 ${
                      a.kind === "walk" ? "!text-teal" : a.kind === "strength" ? "!text-vermilion" : "!text-ink"
                    }`}
                  >
                    {a.kind}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{a.name}</span>
                    <span className="label block truncate">{a.detail ?? `${a.durationMin} min`}</span>
                  </span>
                  <span className="num text-[19px]">{a.kcal}</span>
                </li>
              ))}
              {todayLog.length === 0 && (
                <li className="py-6 font-serif text-lg text-graphite italic">
                  Nothing logged yet — start the walk above or run a round below.
                </li>
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* cardio deck */}
      <section className="border-t border-ink/20 bg-stock/60 py-14">
        <div className="mx-auto max-w-[1600px] px-6 md:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
            <div>
              <p className="label">4.2 — Cardio</p>
              <h2 className="mt-2 text-[clamp(1.8rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
                Rounds deck
              </h2>
            </div>
            <p className="label max-w-[36ch] text-right">
              Each figure demonstrates the movement · kcal from MET × mass × hours
            </p>
          </div>

          <div className="mt-8 grid gap-px bg-ink/15 sm:grid-cols-2 xl:grid-cols-3">
            {CARDIO.map((c) => {
              const mins = durations[c.name];
              const kcal = Math.round(c.met * weight * (mins / 60));
              return (
                <div key={c.name} className="flex gap-4 bg-paper p-5">
                  <div className="w-[104px] shrink-0 border border-ink/15 bg-white/60">
                    <ExerciseFigure kind={c.kind} className="block w-full" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[17px] leading-tight font-black tracking-[-0.01em] uppercase">
                        {c.name}
                      </h3>
                      <span className="label shrink-0">{c.met} MET</span>
                    </div>
                    <p className="label mt-1 normal-case tracking-normal">{c.cue}</p>

                    <div className="mt-auto pt-4">
                      <div className="flex flex-wrap gap-1">
                        {[5, 10, 15, 20, 30].map((m) => (
                          <button
                            key={m}
                            onClick={() => setDurations({ ...durations, [c.name]: m })}
                            className={`px-2 py-1 font-mono text-[12px] transition-colors ${
                              mins === m ? "bg-ink text-paper" : "border border-ink/25 hover:bg-ink/10"
                            }`}
                          >
                            {m}′
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-3">
                        <span className="num text-[26px]">
                          {kcal}
                          <span className="label ml-1">kcal</span>
                        </span>
                        <button
                          onClick={() => void logCardio(c.name, c.met, mins)}
                          className="bg-vermilion px-4 py-2 text-[12px] font-bold tracking-[0.14em] text-white uppercase transition-transform hover:-translate-y-0.5"
                        >
                          Log
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* weight training */}
      <section className="mx-auto max-w-[1600px] px-6 py-14 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
          <div>
            <p className="label">4.3 — Weight training</p>
            <h2 className="mt-2 text-[clamp(1.8rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
              The lift board
            </h2>
          </div>
          <p className="label max-w-[36ch] text-right">
            Sets × reps × load → tonnage · one session logged per day
          </p>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.35fr_1fr]">
          <div>
            <ul className="divide-y divide-ink/10">
              {LIFTS.map((l) => {
                const v = lifts[l.name];
                const inSession = session.includes(l.name);
                const volume = l.name === "Plank" ? 0 : v.sets * v.reps * v.kg;
                return (
                  <li key={l.name} className="flex flex-wrap items-center gap-4 py-4">
                    <div className="w-[76px] shrink-0 border border-ink/15 bg-white/60">
                      <ExerciseFigure kind={l.kind} className="block w-full" />
                    </div>
                    <div className="w-[150px] shrink-0">
                      <h3 className="text-[16px] font-black tracking-[-0.01em] uppercase">{l.name}</h3>
                      <p className="label mt-1">
                        {l.met} MET · {volume > 0 ? `${volume.toLocaleString()} kg` : "isometric"}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <Stepper
                        label="sets"
                        value={v.sets}
                        min={1}
                        max={12}
                        onChange={(n) => setLifts({ ...lifts, [l.name]: { ...v, sets: n } })}
                      />
                      <Stepper
                        label={l.name === "Plank" ? "hold″" : "reps"}
                        value={v.reps}
                        min={1}
                        max={100}
                        onChange={(n) => setLifts({ ...lifts, [l.name]: { ...v, reps: n } })}
                      />
                      <Stepper
                        label="kg"
                        value={v.kg}
                        min={0}
                        max={400}
                        step={2.5}
                        onChange={(n) => setLifts({ ...lifts, [l.name]: { ...v, kg: n } })}
                      />
                    </div>

                    <button
                      onClick={() =>
                        setSession((s) =>
                          s.includes(l.name) ? s.filter((x) => x !== l.name) : [...s, l.name],
                        )
                      }
                      className={`ml-auto px-4 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase transition-colors ${
                        inSession ? "bg-teal text-white" : "border border-ink hover:bg-ink hover:text-paper"
                      }`}
                    >
                      {inSession ? "In session ✓" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border border-ink/25 bg-white/40 p-6">
            <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
              <p className="label">Session sheet</p>
              <p className="label">{sessionRows.length} lifts</p>
            </div>

            {sessionRows.length === 0 ? (
              <p className="mt-5 font-serif text-lg text-graphite italic">
                Add lifts from the board — the sheet totals the tonnage for you.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-ink/10">
                {sessionRows.map((r) => (
                  <li key={r.name} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="text-[14px] font-semibold">{r.name}</span>
                    <span className="font-mono text-[13px] text-graphite">
                      {r.sets}×{r.reps}
                      {r.volume > 0 ? ` @ ${r.kg}kg` : ""}
                    </span>
                    <span className="num w-24 text-right text-[15px]">
                      {r.volume > 0 ? `${r.volume.toLocaleString()} kg` : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 grid grid-cols-2 gap-px bg-ink/15">
              <div className="bg-paper px-4 py-4">
                <p className="label">Tonnage</p>
                <p className="num mt-1 text-[26px]">{totalVolume.toLocaleString()}<span className="label ml-1">kg</span></p>
              </div>
              <div className="bg-paper px-4 py-4">
                <p className="label">Est. burn</p>
                <p className="num mt-1 text-[26px] text-vermilion">{sessionKcal}<span className="label ml-1">kcal</span></p>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <span className="label">Duration</span>
                <span className="font-mono text-[13px]">{sessionMin} min</span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                step={5}
                value={sessionMin}
                onChange={(e) => setSessionMin(Number(e.target.value))}
                className="mt-2 w-full accent-[#2c6f63]"
                aria-label="Session duration in minutes"
              />
            </div>

            <button
              onClick={logSession}
              disabled={sessionRows.length === 0}
              className="mt-5 w-full bg-ink px-6 py-4 text-[13px] font-bold tracking-[0.16em] text-paper uppercase transition-colors hover:bg-vermilion disabled:opacity-40"
            >
              Log session
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

function Readout({
  label,
  value,
  unit,
  big,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  big?: boolean;
  accent?: string;
}) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span
          className={`num leading-none ${big ? "text-[clamp(2.6rem,7vw,4.2rem)]" : "text-[clamp(1.7rem,4vw,2.4rem)]"}`}
          style={{ color: accent }}
        >
          {value}
        </span>
        {unit && <span className="label">{unit}</span>}
      </p>
    </div>
  );
}

function HeadStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-ink/85 px-4 py-3">
      <p className="label !text-paper/60">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="num text-[clamp(1.4rem,3vw,2rem)] text-paper">{value}</span>
        <span className="label !text-paper/60">{unit}</span>
      </p>
    </div>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="border border-ink/25 bg-paper px-2 py-1.5 text-center">
      <span className="label block">{label}</span>
      <div className="mt-1 flex items-center justify-center gap-1">
        <button
          onClick={() => onChange(Math.max(min, Number((value - step).toFixed(1))))}
          className="h-6 w-6 text-[15px] leading-none text-graphite hover:text-vermilion"
          aria-label={`decrease ${label}`}
        >
          −
        </button>
        <input
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
          className="w-12 bg-transparent text-center font-mono text-[15px] outline-none"
          aria-label={label}
        />
        <button
          onClick={() => onChange(Math.min(max, Number((value + step).toFixed(1))))}
          className="h-6 w-6 text-[15px] leading-none text-graphite hover:text-vermilion"
          aria-label={`increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}
