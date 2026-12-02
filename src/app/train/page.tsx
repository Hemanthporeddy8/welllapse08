"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { dayOf, todayKey } from "@/lib/days";
import {
  BODY_TYPES,
  generateWorkoutPlan,
  getEffectiveStepTarget,
  getStrideMeters,
  openProfileEditor,
  recommendStepTarget,
  saveUserProfile,
  useUserProfile,
} from "@/lib/profile";
import type { Activity } from "@/db/schema";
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

const WALK_STORAGE_KEY = "welllapse:active-walk";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

type ActivityMode = "walk" | "run" | "terrace";
type StepSource = "sensor" | "timer";

type PersistedWalk = {
  running: boolean;
  startedAtMs: number | null;
  accumulatedMs: number;
  trackMode: ActivityMode;
  lapMeters: number;
  stepSource: StepSource;
  sensorSteps: number;
  cadence: number;
};

export default function TrainPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [checkinWeight, setCheckinWeight] = useState<number | null>(null);
  const { profile } = useUserProfile();
  const weight = checkinWeight ?? profile?.weightKg ?? 75;
  const stepTarget = getEffectiveStepTarget(profile);
  const recommendedTarget = profile ? recommendStepTarget(profile) : 8000;
  const plan = useMemo(() => generateWorkoutPlan(profile), [profile]);
  const bodyTypeTitle =
    BODY_TYPES.find((b) => b.id === (profile?.bodyType ?? "mesomorph"))?.title ?? "Athletic Frame";
  const t = todayKey();

  // walk / run step tracker (persisted across offline reloads & screen locks)
  const [trackMode, setTrackMode] = useState<ActivityMode>("walk");
  const [lapMeters, setLapMeters] = useState(40);
  const [stepSource, setStepSource] = useState<StepSource>("sensor");
  const [running, setRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [accumulatedMs, setAccumulatedMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [sensorSteps, setSensorSteps] = useState(0);
  const [sensorDetected, setSensorDetected] = useState(false);
  const [cadence, setCadence] = useState(112);
  const [logging, setLogging] = useState(false);
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const hydratedWalkRef = useRef(false);
  const lastStepMsRef = useRef(0);
  const gravityAvgRef = useRef<number | null>(null);
  const armedRef = useRef(true);
  const confirmedWalkingRef = useRef(false);
  const pendingStepMsRef = useRef<number | null>(null);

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

  useEffect(() => {
    Promise.all([api.activities(), api.checkins()])
      .then(([a, c]) => {
        setActivities(a.items);
        const latest = c.items.find((x) => x.weightKg);
        if (latest) setCheckinWeight(Number(latest.weightKg));
      })
      .catch(() => {});
  }, []);

  // Rehydrate any in-progress offline walk/run from localStorage after mount
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(WALK_STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<PersistedWalk>;
          if (
            saved.trackMode === "walk" ||
            saved.trackMode === "run" ||
            saved.trackMode === "terrace"
          ) {
            setTrackMode(saved.trackMode);
          }
          if (typeof saved.lapMeters === "number" && saved.lapMeters >= 15 && saved.lapMeters <= 150) {
            setLapMeters(saved.lapMeters);
          }
          if (saved.stepSource === "sensor" || saved.stepSource === "timer") {
            setStepSource(saved.stepSource);
          }
          if (typeof saved.sensorSteps === "number") setSensorSteps(saved.sensorSteps);
          if (typeof saved.cadence === "number") setCadence(saved.cadence);
          if (typeof saved.accumulatedMs === "number") setAccumulatedMs(saved.accumulatedMs);
          if (saved.running && typeof saved.startedAtMs === "number") {
            setStartedAtMs(saved.startedAtMs);
            setRunning(true);
            setNowMs(Date.now());
          }
        }
      } catch {
        // ignore storage errors
      } finally {
        hydratedWalkRef.current = true;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedWalkRef.current) return;
    try {
      const payload: PersistedWalk = {
        running,
        startedAtMs,
        accumulatedMs,
        trackMode,
        lapMeters,
        stepSource,
        sensorSteps,
        cadence,
      };
      localStorage.setItem(WALK_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [running, startedAtMs, accumulatedMs, trackMode, lapMeters, stepSource, sensorSteps, cadence]);

  // Wall-clock tick so locking phone screen does not freeze elapsed time
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  // Calibrated peak-to-valley + 2-step rhythmic stride detector (prevents idle/tilt false counts)
  useEffect(() => {
    if (!running || stepSource !== "sensor") return;

    gravityAvgRef.current = null;
    armedRef.current = true;
    confirmedWalkingRef.current = false;
    pendingStepMsRef.current = null;
    const sessionStartMs = Date.now();

    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.acceleration;
      const inc = e.accelerationIncludingGravity;
      let delta = 0;

      if (acc && acc.x != null && acc.y != null && acc.z != null) {
        delta = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
      } else if (inc && inc.x != null && inc.y != null && inc.z != null) {
        const mag = Math.sqrt(inc.x * inc.x + inc.y * inc.y + inc.z * inc.z);
        if (gravityAvgRef.current == null) {
          gravityAvgRef.current = mag;
          return;
        }
        gravityAvgRef.current = gravityAvgRef.current * 0.94 + mag * 0.06;
        delta = Math.abs(mag - gravityAvgRef.current);
      } else {
        return;
      }

      setSensorDetected(true);
      const now = Date.now();

      // Ignore first 600ms while sensor settles
      if (now - sessionStartMs < 600) return;

      // Valley reset: must drop back below 1.1 m/s^2 before next stride can fire
      if (!armedRef.current) {
        if (delta < 1.1) {
          armedRef.current = true;
        }
        return;
      }

      // Peak detection: walking stride threshold (> 2.4 m/s^2) + >= 360ms spacing
      if (delta > 2.4 && now - lastStepMsRef.current >= 360) {
        armedRef.current = false;
        const gap = now - lastStepMsRef.current;
        lastStepMsRef.current = now;

        if (confirmedWalkingRef.current) {
          if (gap <= 1400) {
            setSensorSteps((s) => s + 1);
          } else {
            // Long pause: require 2 rhythmic steps again before resuming
            confirmedWalkingRef.current = false;
            pendingStepMsRef.current = now;
          }
        } else if (
          pendingStepMsRef.current != null &&
          now - pendingStepMsRef.current >= 360 &&
          now - pendingStepMsRef.current <= 1300
        ) {
          confirmedWalkingRef.current = true;
          pendingStepMsRef.current = null;
          setSensorSteps((s) => s + 2);
        } else {
          pendingStepMsRef.current = now;
        }
      }
    };

    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [running, stepSource]);

  const sensorActive = running && stepSource === "sensor" && sensorDetected;

  const todayLog = activities.filter((a) => dayOf(a.doneAt) === t);
  const todayKcal = todayLog.reduce((s, a) => s + a.kcal, 0);
  const loggedStepsToday = todayLog.reduce((s, a) => s + a.steps, 0);

  const elapsedMs = accumulatedMs + (running && startedAtMs != null ? Math.max(0, nowMs - startedAtMs) : 0);
  const elapsed = elapsedMs / 1000;
  const timerSteps = Math.floor((elapsed / 60) * cadence);
  const steps = stepSource === "sensor" ? sensorSteps : timerSteps;
  const totalStepsToday = loggedStepsToday + steps;
  const targetPct = Math.min(100, Math.round((totalStepsToday / Math.max(1, stepTarget)) * 100));
  const loggedPct = Math.min(100, (loggedStepsToday / Math.max(1, stepTarget)) * 100);
  const activePct = Math.min(100 - loggedPct, (steps / Math.max(1, stepTarget)) * 100);

  const liveCadence =
    stepSource === "sensor" && elapsed > 5
      ? Math.max(40, Math.min(200, Math.round((steps / elapsed) * 60)))
      : cadence;
  const strideM = getStrideMeters(profile?.heightCm, trackMode);
  const meters = steps * strideM;
  const km = meters / 1000;
  const paceMinPerKm = km > 0.02 && elapsed > 5 ? elapsed / 60 / km : null;
  const lapsCompleted = Math.floor(meters / lapMeters);
  const lapMetersDone = meters % lapMeters;
  const lapProgress = lapMeters > 0 ? lapMetersDone / lapMeters : 0;

  const activeMet =
    trackMode === "run"
      ? liveCadence < 145
        ? 8.0
        : liveCadence < 165
          ? 9.5
          : 11.0
      : liveCadence < 100
        ? 2.8
        : liveCadence < 118
          ? 3.5
          : 4.3;
  const walkKcal = activeMet * weight * (elapsed / 3600);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  function switchActivityMode(next: ActivityMode) {
    setTrackMode(next);
    if (next === "run" && cadence < 140) {
      setCadence(158);
    } else if (next !== "run" && cadence > 140) {
      setCadence(112);
    }
  }

  function updateManualTarget(nextSteps: number) {
    if (!profile) {
      openProfileEditor();
      return;
    }
    saveUserProfile({
      ...profile,
      stepTargetMode: "manual",
      manualStepTarget: nextSteps,
    });
  }

  function setTargetAuto() {
    if (!profile) {
      openProfileEditor();
      return;
    }
    saveUserProfile({
      ...profile,
      stepTargetMode: "auto",
    });
  }

  async function toggleWalk() {
    if (running) {
      const now = Date.now();
      const extra = startedAtMs != null ? Math.max(0, now - startedAtMs) : 0;
      setAccumulatedMs((m) => m + extra);
      setStartedAtMs(null);
      setRunning(false);
      return;
    }

    if (
      stepSource === "sensor" &&
      typeof DeviceMotionEvent !== "undefined" &&
      typeof (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission === "function"
    ) {
      try {
        const perm = await (
          DeviceMotionEvent as unknown as { requestPermission: () => Promise<string> }
        ).requestPermission();
        if (perm !== "granted") {
          setStepSource("timer");
        }
      } catch {
        setStepSource("timer");
      }
    }

    const now = Date.now();
    setStartedAtMs(now);
    setNowMs(now);
    setRunning(true);
  }

  function discardWalk() {
    setRunning(false);
    setStartedAtMs(null);
    setAccumulatedMs(0);
    setSensorSteps(0);
  }

  async function logWalk() {
    if (steps < 10) return;
    setLogging(true);
    try {
      const detail =
        trackMode === "terrace"
          ? `${km.toFixed(2)} km · ${lapsCompleted} laps (${lapMeters}m circle)`
          : trackMode === "run"
            ? `${km.toFixed(2)} km · ${steps.toLocaleString()} steps @ ${liveCadence} spm`
            : `${km.toFixed(2)} km · ${steps.toLocaleString()} steps`;
      const res = await api.addActivity({
        kind: trackMode === "run" ? "run" : "walk",
        name:
          trackMode === "terrace"
            ? "Terrace walk"
            : trackMode === "run"
              ? "Run"
              : "Normal walk",
        kcal: Math.round(walkKcal),
        durationMin: Math.max(1, Math.round(elapsed / 60)),
        steps,
        detail,
      });
      setActivities((a) => [res.item, ...a]);
      discardWalk();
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

  return (
    <main className="overflow-x-clip pb-28">
      {/* header band */}
      <section className="relative grain overflow-hidden border-b border-ink/20 bg-ink">
        <img
          src="/images/plates.jpg"
          alt="Chalked barbell plates"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
          style={{ objectPosition: "60% 55%" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/70 to-ink/25" />
        <div className="relative mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-8 px-5 pt-14 pb-10 md:px-10">
          <div>
            <p className="label !text-paper/70">Section 04 — Train</p>
            <h1 className="mt-3 text-[clamp(2.2rem,8.5vw,6.5rem)] leading-[0.88] font-black tracking-[-0.05em] text-paper uppercase">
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

      {/* step counter & walk / run tracker */}
      <section className="mx-auto max-w-[1600px] px-5 py-12 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
          <div>
            <p className="label">
              4.1 — Daily step counter ·{" "}
              <span className={isOnline ? "text-teal" : "text-vermilion"}>
                {isOnline ? "Offline-ready" : "Offline · saving locally"}
              </span>
            </p>
            <h2 className="mt-2 text-[clamp(1.7rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
              {trackMode === "run"
                ? "Running"
                : trackMode === "terrace"
                  ? "Terrace circle"
                  : "Normal walk"}
            </h2>
          </div>
          <p className="label max-w-[36ch] text-right">
            kcal = MET × {weight.toFixed(0)} kg × hours · {strideM.toFixed(2)} m stride
          </p>
        </div>

        {/* Daily step target summary & Auto/Manual control */}
        <div className="mt-6 border border-ink/25 bg-stock/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="label">Today&apos;s step counter</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="num text-[clamp(2rem,5vw,3rem)] leading-none">
                  {totalStepsToday.toLocaleString()}
                </span>
                <span className="font-mono text-[13px] text-graphite">
                  / {stepTarget.toLocaleString()} steps ({targetPct}%)
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={setTargetAuto}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] ${
                  !profile || profile.stepTargetMode === "auto"
                    ? "bg-ink text-paper"
                    : "border border-ink/25 bg-paper text-ink hover:bg-ink/10"
                }`}
              >
                Auto ({recommendedTarget.toLocaleString()})
              </button>
              <button
                type="button"
                onClick={() => updateManualTarget(profile?.manualStepTarget ?? stepTarget)}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] ${
                  profile?.stepTargetMode === "manual"
                    ? "bg-ink text-paper"
                    : "border border-ink/25 bg-paper text-ink hover:bg-ink/10"
                }`}
              >
                Manual
              </button>
              <button
                type="button"
                onClick={openProfileEditor}
                className="border border-ink/25 bg-paper px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink hover:border-vermilion hover:text-vermilion"
              >
                Body Stats
              </button>
            </div>
          </div>

          <div className="mt-3 flex h-3 w-full overflow-hidden border border-ink/20 bg-paper">
            <div
              className="h-full bg-teal transition-all"
              style={{ width: `${loggedPct}%` }}
              title={`Logged today: ${loggedStepsToday.toLocaleString()} steps`}
            />
            <div
              className="h-full bg-vermilion transition-all"
              style={{ width: `${activePct}%` }}
              title={`Active session: ${steps.toLocaleString()} steps`}
            />
          </div>

          {profile?.stepTargetMode === "manual" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="label">Set target:</span>
              {[5000, 8000, 10000, 12000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateManualTarget(preset)}
                  className={`px-2.5 py-1 font-mono text-[11px] ${
                    stepTarget === preset
                      ? "bg-teal text-paper"
                      : "border border-ink/25 bg-paper hover:bg-ink/10"
                  }`}
                >
                  {preset.toLocaleString()}
                </button>
              ))}
              <input
                type="number"
                step={500}
                min={1000}
                max={50000}
                value={stepTarget}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 1000 && v <= 50000) updateManualTarget(v);
                }}
                aria-label="Custom daily step target"
                className="w-24 border border-ink/30 bg-white/80 px-2.5 py-1 font-mono text-[12px] outline-none focus:border-teal"
              />
            </div>
          )}
        </div>

        {/* Auto-created workout & step plan based on body type + goal */}
        <div className="mt-5 border border-ink/25 bg-white/55 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/15 pb-3">
            <div>
              <p className="label text-teal">
                Auto-Created Plan · {bodyTypeTitle}
              </p>
              <h3 className="mt-1 text-[18px] font-black uppercase tracking-[-0.02em]">
                {plan.title}
              </h3>
              <p className="mt-1 text-[13px] text-graphite">{plan.focus}</p>
            </div>
            <button
              type="button"
              onClick={openProfileEditor}
              className="label border border-ink/25 px-3 py-1.5 hover:border-vermilion hover:text-vermilion"
            >
              Change Body Type
            </button>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="border border-ink/15 bg-paper p-3.5">
              <p className="label">01 · Daily Steps</p>
              <p className="mt-1 font-mono text-[14px] font-bold">
                {plan.dailySteps.toLocaleString()} steps ({plan.activityMode === "run" ? "Run" : "Walk"})
              </p>
              <button
                type="button"
                onClick={() => switchActivityMode(plan.activityMode)}
                className="mt-2.5 border border-ink px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] hover:bg-ink hover:text-paper"
              >
                Use {plan.activityMode === "run" ? "Running" : "Normal Walk"} Mode
              </button>
            </div>

            <div className="border border-ink/15 bg-paper p-3.5">
              <p className="label">02 · Cardio Rounds</p>
              <p className="mt-1 font-mono text-[12px] text-ink">
                {plan.cardio.map((c) => `${c.name} (${c.minutes}m)`).join(" · ")}
              </p>
              <button
                type="button"
                onClick={() => {
                  const next = { ...durations };
                  for (const c of plan.cardio) next[c.name] = c.minutes;
                  setDurations(next);
                  void Promise.all(plan.cardio.map((c) => logCardio(c.name, c.met, c.minutes)));
                }}
                className="mt-2.5 bg-vermilion px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-white hover:opacity-90"
              >
                Log Recommended Cardio
              </button>
            </div>

            <div className="border border-ink/15 bg-paper p-3.5">
              <p className="label">03 · Strength Lifts</p>
              <p className="mt-1 font-mono text-[12px] text-ink">
                {plan.lifts
                  .map((l) => (l.kg > 0 ? `${l.name} ${l.sets}×${l.reps}@${l.kg}kg` : `${l.name} ${l.sets}×${l.reps}m`))
                  .join(" · ")}
              </p>
              <button
                type="button"
                onClick={() => {
                  const updated = { ...lifts };
                  for (const l of plan.lifts) {
                    updated[l.name] = { sets: l.sets, reps: l.reps, kg: l.kg };
                  }
                  setLifts(updated);
                  setSession(plan.lifts.map((l) => l.name));
                }}
                className="mt-2.5 border border-ink bg-ink px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-paper hover:bg-teal hover:border-teal"
              >
                Load into Lift Board
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="border border-ink/25 bg-white/40 p-5 sm:p-6">
            {/* activity mode & step source toggles */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 pb-4">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => switchActivityMode("walk")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                    trackMode === "walk"
                      ? "bg-ink text-paper"
                      : "border border-ink/25 text-ink hover:bg-ink/10"
                  }`}
                >
                  Normal Walk
                </button>
                <button
                  type="button"
                  onClick={() => switchActivityMode("run")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                    trackMode === "run"
                      ? "bg-vermilion text-white"
                      : "border border-ink/25 text-ink hover:bg-ink/10"
                  }`}
                >
                  Running
                </button>
                <button
                  type="button"
                  onClick={() => switchActivityMode("terrace")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                    trackMode === "terrace"
                      ? "bg-ink text-paper"
                      : "border border-ink/25 text-ink hover:bg-ink/10"
                  }`}
                >
                  Terrace Circle
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setStepSource("sensor")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                    stepSource === "sensor"
                      ? "bg-teal text-paper"
                      : "border border-ink/25 text-ink hover:bg-ink/10"
                  }`}
                >
                  Motion Sensor
                </button>
                <button
                  type="button"
                  onClick={() => setStepSource("timer")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                    stepSource === "timer"
                      ? "bg-teal text-paper"
                      : "border border-ink/25 text-ink hover:bg-ink/10"
                  }`}
                >
                  Cadence Timer
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-6 sm:gap-8">
              <Readout label="Steps" value={steps.toLocaleString()} big />
              <Readout label="Elapsed" value={fmt(elapsed)} />
              <Readout label="Distance" value={km.toFixed(2)} unit="km" />
              <Readout
                label="Burned"
                value={Math.round(walkKcal).toString()}
                unit="kcal"
                accent="#e03c1f"
              />
            </div>

            {trackMode === "terrace" && (
              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="label">Terrace circle size ({lapsCompleted} laps done)</span>
                  <div className="flex items-center gap-1">
                    {[20, 35, 50, 80].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setLapMeters(m)}
                        className={`px-2 py-0.5 font-mono text-[11px] transition-colors ${
                          lapMeters === m
                            ? "bg-ink text-paper"
                            : "border border-ink/25 hover:bg-ink/10"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={15}
                  max={150}
                  step={5}
                  value={lapMeters}
                  onChange={(e) => setLapMeters(Number(e.target.value))}
                  className="mt-2 w-full accent-[#2c6f63]"
                  aria-label="Terrace circle circumference in meters"
                />
              </div>
            )}

            {stepSource === "timer" ? (
              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <span className="label">Cadence ({trackMode === "run" ? "Running" : "Walking"})</span>
                  <span className="font-mono text-[13px]">
                    {cadence} spm · {activeMet.toFixed(1)} MET
                  </span>
                </div>
                <input
                  type="range"
                  min={trackMode === "run" ? 130 : 80}
                  max={trackMode === "run" ? 195 : 150}
                  value={cadence}
                  onChange={(e) => setCadence(Number(e.target.value))}
                  className="mt-2 w-full accent-[#e03c1f]"
                  aria-label="Cadence, steps per minute"
                />
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border border-ink/15 bg-paper/70 px-3 py-2.5">
                <span className="label">
                  {running
                    ? sensorActive
                      ? `Sensor active · counting real ${trackMode === "run" ? "running" : "walking"} steps`
                      : "Waiting for 2 rhythmic steps — start moving or switch to Cadence Timer"
                    : "Motion sensor ready · counts real footsteps offline"}
                </span>
                <span className="font-mono text-[12px]">
                  {liveCadence} spm{paceMinPerKm ? ` · ${paceMinPerKm.toFixed(1)} min/km` : ""}
                </span>
              </div>
            )}

            <div className="mt-6 overflow-hidden border border-ink/15 bg-paper">
              {trackMode === "terrace" ? (
                <svg viewBox="0 0 410 156" className="block w-full" role="img" aria-label="Terrace circular walking track">
                  <circle cx={205} cy={72} r={52} fill="none" stroke="#17140f" strokeOpacity={0.14} strokeWidth={10} />
                  <circle cx={205} cy={72} r={41} fill="none" stroke="#17140f" strokeOpacity={0.08} strokeWidth={1} strokeDasharray="4 4" />
                  <circle
                    cx={205}
                    cy={72}
                    r={52}
                    fill="none"
                    stroke="#e03c1f"
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeDasharray={326.73}
                    strokeDashoffset={326.73 * (1 - lapProgress)}
                    transform="rotate(-90 205 72)"
                  />
                  <circle
                    cx={205 + 52 * Math.cos(lapProgress * 2 * Math.PI - Math.PI / 2)}
                    cy={72 + 52 * Math.sin(lapProgress * 2 * Math.PI - Math.PI / 2)}
                    r={7}
                    fill="#17140f"
                    stroke="#f4efe6"
                    strokeWidth={2}
                  />
                  <text
                    x={205}
                    y={66}
                    textAnchor="middle"
                    fill="#17140f"
                    fontSize="20"
                    fontWeight="900"
                    fontFamily="Archivo, sans-serif"
                  >
                    {steps.toLocaleString()}
                  </text>
                  <text
                    x={205}
                    y={82}
                    textAnchor="middle"
                    fill="#5a544a"
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    letterSpacing="1.4"
                  >
                    STEPS · {lapsCompleted} LAPS ({Math.round(lapMetersDone)}/{lapMeters}M)
                  </text>
                  <text
                    x={14}
                    y={144}
                    fill="#5a544a"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    letterSpacing="1.6"
                  >
                    TERRACE CIRCLE · {totalStepsToday.toLocaleString()} / {stepTarget.toLocaleString()} DAILY STEPS
                  </text>
                </svg>
              ) : (
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="label">
                      {trackMode === "run" ? "Running stride" : "Walking stride"} · {strideM.toFixed(2)} m
                    </span>
                    <span className="font-mono text-[12px] font-semibold">
                      {totalStepsToday.toLocaleString()} / {stepTarget.toLocaleString()} steps
                    </span>
                  </div>
                  <div className="mt-3 h-4 w-full overflow-hidden border border-ink/20 bg-stock">
                    <div
                      className={`h-full transition-all ${
                        trackMode === "run" ? "bg-vermilion" : "bg-teal"
                      }`}
                      style={{ width: `${targetPct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="label">
                      {trackMode === "run" && paceMinPerKm
                        ? `Pace ${paceMinPerKm.toFixed(1)} min/km`
                        : `${km.toFixed(2)} km this session`}
                    </span>
                    <span className="label">
                      {Math.max(0, stepTarget - totalStepsToday).toLocaleString()} steps remaining
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void toggleWalk()}
                className={`px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase transition-transform hover:-translate-y-0.5 ${
                  running ? "bg-ink text-paper" : "bg-vermilion text-white"
                }`}
              >
                {running
                  ? trackMode === "run"
                    ? "Pause run"
                    : "Pause walk"
                  : elapsed > 0
                    ? trackMode === "run"
                      ? "Resume run"
                      : "Resume walk"
                    : trackMode === "run"
                      ? "Start run"
                      : "Start walk"}
              </button>
              {(elapsed > 0 || steps > 0) && (
                <>
                  <button
                    type="button"
                    onClick={logWalk}
                    disabled={logging || steps < 10}
                    className="border border-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase hover:bg-ink hover:text-paper disabled:opacity-40"
                  >
                    {logging
                      ? "Logging…"
                      : trackMode === "run"
                        ? "Log this run"
                        : "Log this walk"}
                  </button>
                  <button
                    type="button"
                    onClick={discardWalk}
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
                      a.kind === "walk"
                        ? "!text-teal"
                        : a.kind === "run" || a.kind === "strength"
                          ? "!text-vermilion"
                          : "!text-ink"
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
