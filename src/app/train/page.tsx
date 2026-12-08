"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { dayOf, todayKey } from "@/lib/days";
import { STORE_UPDATED_EVENT } from "@/lib/local-store";
import {
  NATIVE_STEPS_EVENT,
  getNativeStepSnapshot,
  hasNativeStepBridge,
  pauseNativeStepTracking,
  resetNativeStepTracking,
  startNativeStepTracking,
} from "@/lib/native";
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

export default function WalkPage() {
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

  const [trackMode, setTrackMode] = useState<ActivityMode>("walk");
  const [lapMeters, setLapMeters] = useState(40);
  const [stepSource, setStepSource] = useState<StepSource>("sensor");
  const [running, setRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [accumulatedMs, setAccumulatedMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [sensorSteps, setSensorSteps] = useState(0);
  const [sensorDetected, setSensorDetected] = useState(false);
  const [nativeActive, setNativeActive] = useState(false);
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

  useEffect(() => {
    const load = () => {
      Promise.all([api.activities(), api.checkins()])
        .then(([a, c]) => {
          setActivities(a.items);
          const latest = c.items.find((x) => x.weightKg);
          if (latest) setCheckinWeight(Number(latest.weightKg));
        })
        .catch(() => {});
    };
    load();
    window.addEventListener(STORE_UPDATED_EVENT, load);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, load);
  }, []);

  // Rehydrate any active walk/run across restarts + sync native Android background steps
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(WALK_STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<PersistedWalk>;
          if (saved.trackMode === "walk" || saved.trackMode === "run" || saved.trackMode === "terrace") {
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
        const snap = getNativeStepSnapshot();
        if (snap && snap.supported) {
          setNativeActive(true);
          if (snap.steps > 0) setSensorSteps(snap.steps);
          if (snap.running) {
            setRunning(true);
            if (snap.startedAtMs > 0) setStartedAtMs(snap.startedAtMs);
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

  // Native hardware step bridge sync (syncs screen-off + Spotify steps when resuming or ticking)
  useEffect(() => {
    if (!hasNativeStepBridge()) return;
    const syncNative = () => {
      const snap = getNativeStepSnapshot();
      if (!snap || !snap.supported) return;
      setNativeActive(true);
      if (snap.steps > 0 || snap.running) {
        setSensorDetected(true);
        setSensorSteps((prev) => Math.max(prev, snap.steps));
      }
    };
    window.addEventListener(NATIVE_STEPS_EVENT, syncNative);
    document.addEventListener("visibilitychange", syncNative);
    const id = running && stepSource === "sensor" ? window.setInterval(syncNative, 1000) : null;
    return () => {
      window.removeEventListener(NATIVE_STEPS_EVENT, syncNative);
      document.removeEventListener("visibilitychange", syncNative);
      if (id != null) window.clearInterval(id);
    };
  }, [running, stepSource]);

  // Wall-clock tick
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  // Web DeviceMotion fallback (when not using Android native hardware counter)
  useEffect(() => {
    if (!running || stepSource !== "sensor" || nativeActive) return;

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
      if (now - sessionStartMs < 600) return;

      if (!armedRef.current) {
        if (delta < 1.1) armedRef.current = true;
        return;
      }

      if (delta > 2.4 && now - lastStepMsRef.current >= 360) {
        armedRef.current = false;
        const gap = now - lastStepMsRef.current;
        lastStepMsRef.current = now;

        if (confirmedWalkingRef.current) {
          if (gap <= 1400) {
            setSensorSteps((s) => s + 1);
          } else {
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
  }, [running, stepSource, nativeActive]);

  const sensorActive = running && stepSource === "sensor" && (nativeActive || sensorDetected);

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
    if (next === "run" && cadence < 140) setCadence(158);
    else if (next !== "run" && cadence > 140) setCadence(112);
  }

  function updateManualTarget(nextSteps: number) {
    if (!profile) {
      openProfileEditor();
      return;
    }
    saveUserProfile({ ...profile, stepTargetMode: "manual", manualStepTarget: nextSteps });
  }

  function setTargetAuto() {
    if (!profile) {
      openProfileEditor();
      return;
    }
    saveUserProfile({ ...profile, stepTargetMode: "auto" });
  }

  async function toggleWalk() {
    if (running) {
      const now = Date.now();
      const extra = startedAtMs != null ? Math.max(0, now - startedAtMs) : 0;
      setAccumulatedMs((m) => m + extra);
      setStartedAtMs(null);
      setRunning(false);
      pauseNativeStepTracking();
      return;
    }

    if (stepSource === "sensor" && hasNativeStepBridge()) {
      startNativeStepTracking();
      setNativeActive(true);
    } else if (
      stepSource === "sensor" &&
      typeof DeviceMotionEvent !== "undefined" &&
      typeof (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission === "function"
    ) {
      try {
        const perm = await (
          DeviceMotionEvent as unknown as { requestPermission: () => Promise<string> }
        ).requestPermission();
        if (perm !== "granted") setStepSource("timer");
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
    resetNativeStepTracking();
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
        name: trackMode === "terrace" ? "Terrace walk" : trackMode === "run" ? "Run" : "Normal walk",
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

  return (
    <main className="overflow-x-clip pb-28">
      {/* Header Band */}
      <section className="relative grain overflow-hidden border-b border-ink/20 bg-ink">
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-[#1b1915] to-[#261a14]" />
        <div className="relative mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-8 px-5 pt-12 pb-9 md:px-10">
          <div>
            <p className="label !text-paper/70">Section 04 — Walk &amp; Step Counter</p>
            <h1 className="mt-3 text-[clamp(2.2rem,8vw,6rem)] leading-[0.88] font-black tracking-[-0.05em] text-paper uppercase">
              Walk steady,
              <br />
              <span className="text-vermilion">count every step</span>
            </h1>
          </div>
          <div className="grid grid-cols-3 gap-px bg-paper/25">
            <HeadStat label="Burned today" value={todayKcal.toLocaleString()} unit="kcal" />
            <HeadStat label="Sessions" value={String(todayLog.length)} unit="logged" />
            <HeadStat label="Body mass" value={weight.toFixed(1)} unit="kg" />
          </div>
        </div>
      </section>

      {/* Step Counter & Background Status */}
      <section className="mx-auto max-w-[1600px] px-5 py-10 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
          <div>
            <p className="label">
              4.1 — Daily step counter ·{" "}
              <span className={isOnline ? "text-teal" : "text-vermilion"}>
                {isOnline ? "Offline-ready" : "Offline · saving locally"}
              </span>
            </p>
            <h2 className="mt-2 text-[clamp(1.7rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
              {trackMode === "run" ? "Running" : trackMode === "terrace" ? "Terrace circle" : "Normal walk"}
            </h2>
          </div>
          <Link
            href="/workout"
            className="bg-ink px-4 py-2 text-[11px] font-bold tracking-[0.14em] text-paper uppercase hover:bg-vermilion"
          >
            Go to Live Workout &amp; Weights →
          </Link>
        </div>

        {/* Daily Step Target Summary */}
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
            <div className="h-full bg-teal transition-all" style={{ width: `${loggedPct}%` }} />
            <div className="h-full bg-vermilion transition-all" style={{ width: `${activePct}%` }} />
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
                    stepTarget === preset ? "bg-teal text-paper" : "border border-ink/25 bg-paper"
                  }`}
                >
                  {preset.toLocaleString()}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Auto-created summary linking workouts cleanly to /workout */}
        <div className="mt-5 border border-ink/25 bg-white/55 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/15 pb-3">
            <div>
              <p className="label text-teal">Auto-Created Plan · {bodyTypeTitle}</p>
              <h3 className="mt-1 text-[18px] font-black uppercase tracking-[-0.02em]">{plan.title}</h3>
            </div>
            <Link
              href="/workout"
              className="border border-ink bg-ink px-3 py-1.5 font-mono text-[11px] font-semibold text-paper uppercase hover:bg-vermilion hover:border-vermilion"
            >
              Open Live Workout →
            </Link>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3 text-[12px] font-mono">
            <div className="border border-ink/15 bg-paper p-3">
              <span className="label block">Daily Walk Goal</span>
              <strong className="mt-1 block text-ink">{plan.dailySteps.toLocaleString()} steps</strong>
            </div>
            <div className="border border-ink/15 bg-paper p-3">
              <span className="label block">Recommended Cardio</span>
              <strong className="mt-1 block text-ink">
                {plan.cardio.map((c) => `${c.name} (${c.minutes}m)`).join(" · ")}
              </strong>
            </div>
            <div className="border border-ink/15 bg-paper p-3">
              <span className="label block">Recommended Strength</span>
              <strong className="mt-1 block text-ink">
                {plan.lifts.map((l) => (l.kg > 0 ? `${l.name} ${l.kg}kg` : l.name)).join(" · ")}
              </strong>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="border border-ink/25 bg-white/40 p-5 sm:p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 pb-4">
              <div className="flex flex-wrap gap-1.5">
                {(["walk", "run", "terrace"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchActivityMode(m)}
                    className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] ${
                      trackMode === m
                        ? m === "run"
                          ? "bg-vermilion text-white"
                          : "bg-ink text-paper"
                        : "border border-ink/25 text-ink hover:bg-ink/10"
                    }`}
                  >
                    {m === "terrace" ? "Terrace Circle" : m === "run" ? "Running" : "Normal Walk"}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setStepSource("sensor")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] ${
                    stepSource === "sensor" ? "bg-teal text-paper" : "border border-ink/25 text-ink"
                  }`}
                >
                  {nativeActive ? "Background Sensor" : "Motion Sensor"}
                </button>
                <button
                  type="button"
                  onClick={() => setStepSource("timer")}
                  className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] ${
                    stepSource === "timer" ? "bg-teal text-paper" : "border border-ink/25 text-ink"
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
              <Readout label="Burned" value={Math.round(walkKcal).toString()} unit="kcal" accent="#e03c1f" />
            </div>

            {trackMode === "terrace" && (
              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="label">Terrace circle ({lapsCompleted} laps)</span>
                  <div className="flex gap-1">
                    {[20, 35, 50, 80].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setLapMeters(m)}
                        className={`px-2 py-0.5 font-mono text-[11px] ${
                          lapMeters === m ? "bg-ink text-paper" : "border border-ink/25"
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
                  aria-label="Terrace circle meters"
                />
              </div>
            )}

            {stepSource === "timer" ? (
              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <span className="label">Cadence</span>
                  <span className="font-mono text-[13px]">{cadence} spm · {activeMet.toFixed(1)} MET</span>
                </div>
                <input
                  type="range"
                  min={trackMode === "run" ? 130 : 80}
                  max={trackMode === "run" ? 195 : 150}
                  value={cadence}
                  onChange={(e) => setCadence(Number(e.target.value))}
                  className="mt-2 w-full accent-[#e03c1f]"
                  aria-label="Cadence steps per minute"
                />
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border border-ink/15 bg-paper/70 px-3 py-2.5">
                <span className="label">
                  {nativeActive
                    ? running
                      ? "Hardware Pedometer Active · Keeps counting with Screen Off & Spotify"
                      : "Hardware Pedometer Ready · Keeps counting in background"
                    : running
                      ? sensorActive
                        ? "Sensor active · counting steps"
                        : "Waiting for 2 rhythmic steps…"
                      : "Motion sensor ready"}
                </span>
                <span className="font-mono text-[12px]">
                  {liveCadence} spm{paceMinPerKm ? ` · ${paceMinPerKm.toFixed(1)} min/km` : ""}
                </span>
              </div>
            )}

            <div className="mt-6 overflow-hidden border border-ink/15 bg-paper p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="label">
                  {trackMode === "terrace"
                    ? `${lapsCompleted} laps · ${Math.round(lapMetersDone)}/${lapMeters}m`
                    : `${trackMode === "run" ? "Running" : "Walking"} stride · ${strideM.toFixed(2)} m`}
                </span>
                <span className="font-mono text-[12px] font-semibold">
                  {Math.round(lapProgress * 100)}% lap · {km.toFixed(2)} km
                </span>
              </div>
              <div className="mt-3 h-4 w-full overflow-hidden border border-ink/20 bg-stock">
                <div
                  className={`h-full transition-all ${trackMode === "run" ? "bg-vermilion" : "bg-teal"}`}
                  style={{ width: `${targetPct}%` }}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void toggleWalk()}
                className={`px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase ${
                  running ? "bg-ink text-paper" : "bg-vermilion text-white"
                }`}
              >
                {running ? "Pause" : elapsed > 0 ? "Resume" : trackMode === "run" ? "Start run" : "Start walk"}
              </button>
              {(elapsed > 0 || steps > 0) && (
                <>
                  <button
                    type="button"
                    onClick={logWalk}
                    disabled={logging || steps < 10}
                    className="border border-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase hover:bg-ink hover:text-paper disabled:opacity-40"
                  >
                    {logging ? "Logging…" : "Log session"}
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
                  <span className="label w-16 shrink-0 !text-teal">{a.kind}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{a.name}</span>
                    <span className="label block truncate">{a.detail ?? `${a.durationMin} min`}</span>
                  </span>
                  <span className="num text-[19px]">{a.kcal}</span>
                </li>
              ))}
              {todayLog.length === 0 && (
                <li className="py-6 font-serif text-lg text-graphite italic">
                  Start walking with the counter above — or head to Workout for live cardio &amp; lifts.
                </li>
              )}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}

function Readout({ label, value, unit, big, accent }: { label: string; value: string; unit?: string; big?: boolean; accent?: string }) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className={`num leading-none ${big ? "text-[clamp(2.4rem,6vw,3.8rem)]" : "text-[clamp(1.6rem,3.6vw,2.2rem)]"}`} style={{ color: accent }}>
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
