"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import WorkoutScene from "@/components/WorkoutScene";
import { api } from "@/lib/client";
import { dayOf, todayKey } from "@/lib/days";
import { STORE_UPDATED_EVENT } from "@/lib/local-store";
import { useUserProfile } from "@/lib/profile";
import {
  BAR_OPTIONS,
  CARDIO_EXERCISES,
  PLATE_SIZES,
  STRENGTH_EXERCISES,
  WORKOUT_VARIATIONS,
  calcPlateWeight,
  emptyPlates,
  type CardioExercise,
  type PlateCounts,
  type PlateSize,
} from "@/lib/workout-data";
import type { Activity } from "@/db/schema";

type ConfiguredLift = {
  name: string;
  kind: string;
  met: number;
  isBodyweight?: boolean;
  useWeight: boolean;
  cue: string;
  sets: number;
  reps: number;
  barKg: number;
  plates: PlateCounts;
  totalKg: number;
};

type LiveCardioState = {
  exercise: CardioExercise;
  targetMin: number;
  elapsedSec: number;
  paused: boolean;
};

type LiveStrengthState = {
  queue: ConfiguredLift[];
  exerciseIdx: number;
  setNumber: number;
  completedSets: number;
  completedTonnageKg: number;
  elapsedSec: number;
  restSecLeft: number;
  paused: boolean;
};

function makeDefaultLifts(): Record<string, ConfiguredLift> {
  const out: Record<string, ConfiguredLift> = {};
  for (const s of STRENGTH_EXERCISES) {
    const plates = { ...emptyPlates(), ...s.defaultPlates };
    out[s.name] = {
      name: s.name,
      kind: s.kind,
      met: s.met,
      isBodyweight: s.isBodyweight,
      useWeight: !s.isBodyweight,
      cue: s.cue,
      sets: s.defaultSets,
      reps: s.defaultReps,
      barKg: s.defaultBarKg,
      plates,
      totalKg: s.isBodyweight ? 0 : calcPlateWeight(s.defaultBarKg, plates),
    };
  }
  return out;
}

function summarizePlates(plates: PlateCounts): string {
  const parts: string[] = [];
  for (const size of PLATE_SIZES) {
    const c = plates[size] || 0;
    if (c > 0) parts.push(`${c}×${size}kg`);
  }
  return parts.length > 0 ? parts.join(" + ") : "No plates";
}

export default function WorkoutPage() {
  const { profile } = useUserProfile();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [checkinWeight, setCheckinWeight] = useState<number | null>(null);
  const weight = checkinWeight ?? profile?.weightKg ?? 72;

  const [tab, setTab] = useState<"strength" | "cardio">("strength");
  const [durations, setDurations] = useState<Record<string, number>>(() =>
    Object.fromEntries(CARDIO_EXERCISES.map((c) => [c.name, c.defaultMin])),
  );

  const [lifts, setLifts] = useState<Record<string, ConfiguredLift>>(makeDefaultLifts);
  const [activeLiftName, setActiveLiftName] = useState<string>(STRENGTH_EXERCISES[0].name);
  const [queueNames, setQueueNames] = useState<string[]>(["Back Squat", "Bench Press"]);
  const [showDemo, setShowDemo] = useState(true);
  const [variationId, setVariationId] = useState<string>(WORKOUT_VARIATIONS[0].id);

  const [liveCardio, setLiveCardio] = useState<LiveCardioState | null>(null);
  const [liveStrength, setLiveStrength] = useState<LiveStrengthState | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([api.activities(), api.checkins()])
        .then(([a, c]) => {
          if (!active) return;
          setActivities(a.items);
          const latest = c.items.find((x) => x.weightKg);
          if (latest) setCheckinWeight(Number(latest.weightKg));
        })
        .catch(() => {});
    };
    load();
    window.addEventListener(STORE_UPDATED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(STORE_UPDATED_EVENT, load);
    };
  }, []);

  // Tick live cardio session
  useEffect(() => {
    if (!liveCardio || liveCardio.paused) return;
    const id = window.setInterval(() => {
      setLiveCardio((cur) => {
        if (!cur || cur.paused) return cur;
        return { ...cur, elapsedSec: cur.elapsedSec + 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [liveCardio]);

  // Tick live strength workout + rest timer
  useEffect(() => {
    if (!liveStrength || liveStrength.paused) return;
    const id = window.setInterval(() => {
      setLiveStrength((cur) => {
        if (!cur || cur.paused) return cur;
        return {
          ...cur,
          elapsedSec: cur.elapsedSec + 1,
          restSecLeft: Math.max(0, cur.restSecLeft - 1),
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [liveStrength]);

  const today = todayKey();
  const workoutToday = useMemo(
    () =>
      activities.filter(
        (a) => dayOf(a.doneAt) === today && (a.kind === "cardio" || a.kind === "strength"),
      ),
    [activities, today],
  );
  const todayWorkoutKcal = workoutToday.reduce((s, a) => s + a.kcal, 0);

  const selectedLift = lifts[activeLiftName] ?? lifts[STRENGTH_EXERCISES[0].name];
  const activeVariation =
    WORKOUT_VARIATIONS.find((v) => v.id === variationId) ?? WORKOUT_VARIATIONS[0];

  function toggleUseWeight(name: string, weighted: boolean) {
    setLifts((prev) => {
      const cur = prev[name];
      if (!cur) return prev;
      return {
        ...prev,
        [name]: {
          ...cur,
          useWeight: weighted,
          totalKg: weighted ? calcPlateWeight(cur.barKg, cur.plates) : 0,
        },
      };
    });
  }

  const queueItems = useMemo(
    () => queueNames.map((n) => lifts[n]).filter(Boolean),
    [queueNames, lifts],
  );

  function updateLiftPlates(name: string, barKg: number, nextPlates: PlateCounts) {
    setLifts((prev) => {
      const cur = prev[name];
      if (!cur) return prev;
      return {
        ...prev,
        [name]: {
          ...cur,
          barKg,
          plates: nextPlates,
          totalKg: cur.isBodyweight ? 0 : calcPlateWeight(barKg, nextPlates),
        },
      };
    });
  }

  function changePlateCount(size: PlateSize, delta: number) {
    const curCount = selectedLift.plates[size] || 0;
    const nextCount = Math.max(0, Math.min(20, curCount + delta));
    const nextPlates = { ...selectedLift.plates, [size]: nextCount };
    updateLiftPlates(selectedLift.name, selectedLift.barKg, nextPlates);
  }

  function updateLiftSetsReps(name: string, patch: { sets?: number; reps?: number }) {
    setLifts((prev) => {
      const cur = prev[name];
      if (!cur) return prev;
      return { ...prev, [name]: { ...cur, ...patch } };
    });
  }

  function toggleQueue(name: string) {
    setQueueNames((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  }

  function startLiveCardio(exercise: CardioExercise) {
    setStatusNote(null);
    setLiveStrength(null);
    setLiveCardio({
      exercise,
      targetMin: durations[exercise.name] ?? exercise.defaultMin,
      elapsedSec: 0,
      paused: false,
    });
  }

  async function finishLiveCardio() {
    if (!liveCardio) return;
    if (liveCardio.elapsedSec < 5) {
      setStatusNote("Do at least 5 seconds of live movement before logging.");
      return;
    }
    setSaving(true);
    try {
      const mins = Math.max(1, Math.round(liveCardio.elapsedSec / 60));
      const kcal = Math.max(
        1,
        Math.round(liveCardio.exercise.met * weight * (liveCardio.elapsedSec / 3600)),
      );
      const res = await api.addActivity({
        kind: "cardio",
        name: liveCardio.exercise.name,
        kcal,
        durationMin: mins,
        steps: 0,
        detail: `Live session · ${fmtTime(liveCardio.elapsedSec)} (${liveCardio.exercise.met} MET)`,
      });
      setActivities((prev) => [res.item, ...prev]);
      setStatusNote(`Saved live ${liveCardio.exercise.name}: ${kcal} kcal.`);
      setLiveCardio(null);
    } finally {
      setSaving(false);
    }
  }

  function startLiveStrength() {
    if (queueItems.length === 0) return;
    setStatusNote(null);
    setLiveCardio(null);
    setLiveStrength({
      queue: queueItems,
      exerciseIdx: 0,
      setNumber: 1,
      completedSets: 0,
      completedTonnageKg: 0,
      elapsedSec: 0,
      restSecLeft: 0,
      paused: false,
    });
  }

  function completeCurrentSet() {
    if (!liveStrength) return;
    const current = liveStrength.queue[liveStrength.exerciseIdx];
    if (!current) return;

    const setTonnage = current.isBodyweight ? 0 : current.reps * current.totalKg;
    const nextCompletedSets = liveStrength.completedSets + 1;
    const nextTonnage = liveStrength.completedTonnageKg + setTonnage;

    if (liveStrength.setNumber < current.sets) {
      setLiveStrength({
        ...liveStrength,
        setNumber: liveStrength.setNumber + 1,
        completedSets: nextCompletedSets,
        completedTonnageKg: nextTonnage,
        restSecLeft: 60,
      });
    } else if (liveStrength.exerciseIdx + 1 < liveStrength.queue.length) {
      setLiveStrength({
        ...liveStrength,
        exerciseIdx: liveStrength.exerciseIdx + 1,
        setNumber: 1,
        completedSets: nextCompletedSets,
        completedTonnageKg: nextTonnage,
        restSecLeft: 75,
      });
    } else {
      void finishLiveStrength({
        ...liveStrength,
        completedSets: nextCompletedSets,
        completedTonnageKg: nextTonnage,
      });
    }
  }

  async function finishLiveStrength(stateOverride?: LiveStrengthState) {
    const st = stateOverride ?? liveStrength;
    if (!st) return;
    if (st.completedSets === 0) {
      setStatusNote("Complete at least 1 live set before saving workout.");
      return;
    }
    setSaving(true);
    try {
      const mins = Math.max(1, Math.round(st.elapsedSec / 60));
      const avgMet =
        st.queue.reduce((s, q) => s + q.met, 0) / Math.max(1, st.queue.length);
      const kcal = Math.max(
        5,
        Math.round(avgMet * weight * Math.max(st.elapsedSec / 3600, st.completedSets * 0.02)),
      );
      const liftList = st.queue
        .map((q) => (q.totalKg > 0 ? `${q.name} @ ${q.totalKg}kg` : q.name))
        .join(" · ");

      const res = await api.addActivity({
        kind: "strength",
        name: "Live weight workout",
        kcal,
        durationMin: mins,
        steps: 0,
        detail: `${st.completedSets} live sets · ${Math.round(st.completedTonnageKg).toLocaleString()} kg tonnage · ${liftList}`,
      });
      setActivities((prev) => [res.item, ...prev]);
      setStatusNote(
        `Saved ${st.completedSets} live sets (${Math.round(st.completedTonnageKg)} kg, ${kcal} kcal).`,
      );
      setLiveStrength(null);
    } finally {
      setSaving(false);
    }
  }

  const fmtTime = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <main className="overflow-x-clip pb-28">
      {/* Header Band */}
      <section className="relative overflow-hidden border-b border-ink/20 bg-ink text-paper">
        <div className="mx-auto max-w-[1600px] px-5 pt-10 pb-8 md:px-10 md:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="label !text-vermilion">05 — Live Exercise &amp; Weights</p>
            <div className="flex gap-2">
              <Link
                href="/train"
                className="border border-white/25 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-paper/80 uppercase hover:border-white"
              >
                Go to Walking Steps →
              </Link>
            </div>
          </div>

          <div className="mt-4 grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <h1 className="text-[clamp(2.2rem,5.5vw,4.3rem)] leading-[0.94] font-black tracking-[-0.04em] uppercase">
              No fake auto-logs.
              <br />
              <span className="text-vermilion">Do it live.</span>
            </h1>

            <div className="grid grid-cols-3 gap-px border border-white/15 bg-white/15">
              <WorkoutStat label="Workout Today" value={String(todayWorkoutKcal)} unit="kcal" />
              <WorkoutStat label="Sessions" value={String(workoutToday.length)} unit="logged" />
              <WorkoutStat label="Mode" value="LIVE" unit="required" />
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE LIVE SESSION OVERLAY / STAGE */}
      {liveCardio && (
        <section className="border-b-4 border-vermilion bg-ink px-5 py-8 text-paper md:px-10">
          <div className="mx-auto grid max-w-[1400px] items-center gap-8 md:grid-cols-[320px_1fr]">
            <div className="h-[260px] w-full overflow-hidden border border-white/20 bg-[#13161c]">
              <WorkoutScene kind={liveCardio.exercise.kind} paused={liveCardio.paused} />
            </div>
            <div>
              <p className="label !text-vermilion">Live Cardio In Progress</p>
              <h2 className="mt-1 text-3xl font-black tracking-[-0.03em] uppercase">
                {liveCardio.exercise.name}
              </h2>
              <p className="mt-1 text-[14px] text-paper/70">{liveCardio.exercise.cue}</p>

              <div className="mt-5 flex flex-wrap items-baseline gap-6">
                <div>
                  <span className="label !text-paper/55 block">Live Timer</span>
                  <span className="num text-5xl text-paper">{fmtTime(liveCardio.elapsedSec)}</span>
                  <span className="ml-2 font-mono text-xs text-paper/50">
                    / {liveCardio.targetMin}:00 target
                  </span>
                </div>
                <div>
                  <span className="label !text-paper/55 block">Live Burn</span>
                  <span className="num text-4xl text-vermilion">
                    {Math.round(liveCardio.exercise.met * weight * (liveCardio.elapsedSec / 3600))}
                    <span className="ml-1 text-sm text-paper/60">kcal</span>
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setLiveCardio((cur) => (cur ? { ...cur, paused: !cur.paused } : null))
                  }
                  className="border border-white/35 px-5 py-3 text-[12px] font-bold tracking-[0.14em] uppercase hover:bg-white/10"
                >
                  {liveCardio.paused ? "Resume" : "Pause"}
                </button>
                <button
                  type="button"
                  onClick={() => void finishLiveCardio()}
                  disabled={saving || liveCardio.elapsedSec < 5}
                  className="bg-vermilion px-6 py-3 text-[12px] font-bold tracking-[0.14em] text-white uppercase disabled:opacity-40"
                >
                  {saving ? "Saving…" : "Finish & Save Session"}
                </button>
                <button
                  type="button"
                  onClick={() => setLiveCardio(null)}
                  className="border border-white/20 px-4 py-3 text-[12px] font-bold tracking-[0.14em] text-paper/65 uppercase hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {liveStrength && (
        <section className="border-b-4 border-teal bg-ink px-5 py-8 text-paper md:px-10">
          {(() => {
            const cur = liveStrength.queue[liveStrength.exerciseIdx];
            if (!cur) return null;
            return (
              <div className="mx-auto grid max-w-[1400px] items-center gap-8 md:grid-cols-[320px_1fr]">
                <div className="h-[260px] w-full overflow-hidden border border-white/20 bg-[#13161c]">
                  <WorkoutScene
                    kind={cur.kind}
                    paused={liveStrength.paused}
                    barKg={cur.barKg}
                    plates={cur.plates}
                  />
                </div>
                <div>
                  <p className="label !text-teal-300">
                    Live Lift {liveStrength.exerciseIdx + 1} of {liveStrength.queue.length} · Set{" "}
                    {liveStrength.setNumber} of {cur.sets}
                  </p>
                  <h2 className="mt-1 text-3xl font-black tracking-[-0.03em] uppercase">
                    {cur.name}
                  </h2>
                  <p className="mt-1 font-mono text-[14px] text-amber-300">
                    {cur.isBodyweight
                      ? `Bodyweight hold · ${cur.reps}s`
                      : `${cur.reps} reps @ ${cur.totalKg} kg (${cur.barKg}kg bar + ${summarizePlates(cur.plates)})`}
                  </p>

                  <div className="mt-5 flex flex-wrap items-baseline gap-6">
                    <div>
                      <span className="label !text-paper/55 block">Workout Elapsed</span>
                      <span className="num text-4xl">{fmtTime(liveStrength.elapsedSec)}</span>
                    </div>
                    <div>
                      <span className="label !text-paper/55 block">Sets Completed</span>
                      <span className="num text-4xl text-teal-300">
                        {liveStrength.completedSets}
                      </span>
                    </div>
                    <div>
                      <span className="label !text-paper/55 block">Real Tonnage</span>
                      <span className="num text-4xl text-vermilion">
                        {Math.round(liveStrength.completedTonnageKg)}
                        <span className="ml-1 text-sm text-paper/60">kg</span>
                      </span>
                    </div>
                    {liveStrength.restSecLeft > 0 && (
                      <div className="border border-amber-400/50 bg-amber-500/15 px-4 py-2">
                        <span className="label !text-amber-200 block">Rest Timer</span>
                        <span className="num text-2xl text-amber-300">
                          {liveStrength.restSecLeft}s
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={completeCurrentSet}
                      className="bg-teal px-6 py-3 text-[12px] font-bold tracking-[0.14em] text-white uppercase hover:opacity-90"
                    >
                      Complete Set {liveStrength.setNumber} ✓
                    </button>
                    {liveStrength.restSecLeft > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLiveStrength((s) => (s ? { ...s, restSecLeft: 0 } : null))
                        }
                        className="border border-amber-400/50 px-4 py-3 text-[12px] font-bold tracking-[0.12em] text-amber-200 uppercase"
                      >
                        Skip Rest
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void finishLiveStrength()}
                      disabled={saving || liveStrength.completedSets === 0}
                      className="bg-vermilion px-5 py-3 text-[12px] font-bold tracking-[0.14em] text-white uppercase disabled:opacity-40"
                    >
                      {saving ? "Saving…" : "Finish & Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveStrength(null)}
                      className="border border-white/20 px-4 py-3 text-[12px] font-bold tracking-[0.14em] text-paper/65 uppercase"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* Mode Switch Tabs */}
      <section className="mx-auto max-w-[1600px] px-5 pt-8 md:px-10">
        {statusNote && (
          <p className="mb-5 border-l-4 border-teal bg-teal/10 px-4 py-3 text-[14px] font-semibold text-ink">
            {statusNote}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("strength")}
              className={`px-5 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase ${
                tab === "strength"
                  ? "bg-ink text-paper"
                  : "border border-ink/25 text-ink hover:bg-ink/5"
              }`}
            >
              10 Workouts + Optional Weights
            </button>
            <button
              type="button"
              onClick={() => setTab("cardio")}
              className={`px-5 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase ${
                tab === "cardio"
                  ? "bg-ink text-paper"
                  : "border border-ink/25 text-ink hover:bg-ink/5"
              }`}
            >
              Live Cardio Rounds
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            className={`px-4 py-2.5 text-[12px] font-bold tracking-[0.14em] uppercase ${
              showDemo
                ? "bg-vermilion text-white"
                : "border border-ink/30 text-ink hover:border-ink"
            }`}
          >
            {showDemo ? "Hide 3D Demo" : "Watch 3D Demo"}
          </button>
        </div>

        {/* 3D WORKOUT DEMO & 10 VARIATIONS SELECTOR */}
        {showDemo && !liveStrength && !liveCardio && (
          <div className="mt-6 grid gap-6 border border-ink/25 bg-ink p-5 text-paper lg:grid-cols-[360px_1fr]">
            <div className="h-[280px] w-full overflow-hidden border border-white/15 bg-[#13161c]">
              <WorkoutScene
                kind={selectedLift.kind}
                paused={false}
                barKg={selectedLift.barKg}
                plates={selectedLift.plates}
                speedMul={activeVariation.speedMul}
                pauseBottom={activeVariation.pauseBottom}
                weighted={selectedLift.useWeight}
              />
            </div>

            <div className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="label !text-vermilion">3D Form Demo · {selectedLift.name}</p>
                  <span className="font-mono text-[11px] text-amber-300">
                    {activeVariation.label} · {activeVariation.tempoNote}
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-paper/75">{selectedLift.cue}</p>

                <p className="label mt-4 !text-paper/55">10 Training Variations (Tap to Preview 3D)</p>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {WORKOUT_VARIATIONS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariationId(v.id)}
                      className={`border px-2.5 py-2 text-left font-mono text-[10px] uppercase transition-colors ${
                        variationId === v.id
                          ? "border-vermilion bg-vermilion/25 text-white"
                          : "border-white/15 bg-white/5 text-paper/75 hover:border-white/40"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WEIGHT TRAINING + PLATE CALCULATOR */}
        {tab === "strength" && (
          <div className="mt-8 grid gap-10 lg:grid-cols-[1.25fr_1fr]">
            <div className="space-y-6">
              {/* Exercise Selector */}
              <div>
                <p className="label">Step 1 · Pick Exercise</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {STRENGTH_EXERCISES.map((s) => {
                    const cfg = lifts[s.name];
                    const selected = activeLiftName === s.name;
                    const inQ = queueNames.includes(s.name);
                    return (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => setActiveLiftName(s.name)}
                        className={`flex items-center justify-between gap-3 border p-3.5 text-left transition-colors ${
                          selected
                            ? "border-vermilion bg-vermilion/10"
                            : "border-ink/20 bg-paper hover:border-ink"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-black uppercase">{s.name}</p>
                          <p className="font-mono text-[11px] text-graphite">
                            {!cfg.useWeight || cfg.isBodyweight
                              ? `Bodyweight · ${cfg.sets}×${cfg.reps}${cfg.isBodyweight ? "s" : ""}`
                              : `${cfg.totalKg} kg · ${cfg.sets}×${cfg.reps}`}
                          </p>
                        </div>
                        {inQ && (
                          <span className="shrink-0 font-mono text-[10px] font-bold text-teal uppercase">
                            ✓ Queued
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weight Optional Toggle + Plate Calculator */}
              <div className="border border-ink/25 bg-white/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 pb-3">
                  <div>
                    <p className="label !text-vermilion">Step 2 · Weight (Optional)</p>
                    <h2 className="mt-1 text-xl font-black uppercase">
                      {selectedLift.name}
                    </h2>
                  </div>
                  <div className="flex border border-ink/25 bg-paper p-0.5">
                    <button
                      type="button"
                      onClick={() => toggleUseWeight(selectedLift.name, false)}
                      className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase ${
                        !selectedLift.useWeight ? "bg-ink text-paper" : "text-graphite"
                      }`}
                    >
                      Bodyweight (0 kg)
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleUseWeight(selectedLift.name, true)}
                      className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase ${
                        selectedLift.useWeight ? "bg-vermilion text-white" : "text-graphite"
                      }`}
                    >
                      Weighted ({selectedLift.totalKg} kg)
                    </button>
                  </div>
                </div>

                {selectedLift.useWeight && !selectedLift.isBodyweight ? (
                  <>

                  {/* Choose Bar Weight */}
                  <div className="mt-4">
                    <p className="label">1. Select Bar / Dumbbell Base</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {BAR_OPTIONS.map((b) => (
                        <button
                          key={b.kg}
                          type="button"
                          onClick={() =>
                            updateLiftPlates(selectedLift.name, b.kg, selectedLift.plates)
                          }
                          className={`border px-3 py-2 text-[12px] font-bold ${
                            selectedLift.barKg === b.kg
                              ? "border-ink bg-ink text-paper"
                              : "border-ink/25 bg-paper hover:bg-ink/5"
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Enter How Many Weight Plates */}
                  <div className="mt-5">
                    <p className="label">2. Enter How Many Total Weight Plates Are Loaded</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {PLATE_SIZES.map((size) => {
                        const count = selectedLift.plates[size] || 0;
                        return (
                          <div
                            key={size}
                            className="flex items-center justify-between border border-ink/20 bg-paper px-3 py-2.5"
                          >
                            <div>
                              <p className="font-mono text-[14px] font-bold">{size} kg</p>
                              <p className="font-mono text-[10px] text-graphite">
                                {(size * count).toFixed(count > 0 && size % 1 !== 0 ? 1 : 0)} kg total
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => changePlateCount(size, -1)}
                                className="h-7 w-7 border border-ink/25 text-base font-bold hover:border-vermilion hover:text-vermilion"
                                aria-label={`remove ${size}kg plate`}
                              >
                                −
                              </button>
                              <span className="w-6 text-center font-mono text-[14px] font-bold">
                                {count}
                              </span>
                              <button
                                type="button"
                                onClick={() => changePlateCount(size, 1)}
                                className="h-7 w-7 border border-ink/25 text-base font-bold hover:border-vermilion hover:text-vermilion"
                                aria-label={`add ${size}kg plate`}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-2 font-mono text-[12px] text-graphite">
                      Formula: {selectedLift.barKg} kg base + {summarizePlates(selectedLift.plates)} ={" "}
                      <strong className="text-ink">{selectedLift.totalKg} kg</strong>
                    </p>
                  </div>
                  </>
                ) : (
                  <p className="mt-4 text-[14px] text-graphite">
                    Bodyweight mode active (0 kg external load) — {selectedLift.cue}
                  </p>
                )}
              </div>

              {/* Sets & Reps + Add to Live Session */}
              <div className="flex flex-wrap items-center justify-between gap-4 border border-ink/20 bg-paper p-4">
                <div className="flex gap-3">
                  <MiniStepper
                    label="Sets"
                    value={selectedLift.sets}
                    min={1}
                    max={8}
                    onChange={(sets) => updateLiftSetsReps(selectedLift.name, { sets })}
                  />
                  <MiniStepper
                    label={selectedLift.isBodyweight ? "Hold (s)" : "Reps"}
                    value={selectedLift.reps}
                    min={selectedLift.isBodyweight ? 15 : 1}
                    max={selectedLift.isBodyweight ? 180 : 30}
                    step={selectedLift.isBodyweight ? 15 : 1}
                    onChange={(reps) => updateLiftSetsReps(selectedLift.name, { reps })}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => toggleQueue(selectedLift.name)}
                  className={`px-5 py-3 text-[12px] font-bold tracking-[0.14em] uppercase ${
                    queueNames.includes(selectedLift.name)
                      ? "bg-teal text-white"
                      : "bg-ink text-paper hover:bg-vermilion"
                  }`}
                >
                  {queueNames.includes(selectedLift.name)
                    ? "In Live Queue ✓ (Remove)"
                    : "Add to Live Workout"}
                </button>
              </div>
            </div>

            {/* Live Workout Queue Card */}
            <div className="border border-ink/25 bg-white/50 p-6">
              <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
                <p className="label">Step 3 · Live Workout Queue</p>
                <p className="label">{queueItems.length} exercises</p>
              </div>

              {queueItems.length === 0 ? (
                <p className="mt-5 font-serif text-lg text-graphite italic">
                  Configure plates on your exercises and add them here to begin a live session.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-ink/10">
                  {queueItems.map((q) => (
                    <li key={q.name} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-[14px] font-bold uppercase">{q.name}</p>
                        <p className="font-mono text-[11px] text-graphite">
                          {q.sets} sets × {q.reps} {q.isBodyweight ? "sec" : "reps"}
                          {!q.isBodyweight ? ` · ${q.barKg}kg bar + ${summarizePlates(q.plates)}` : ""}
                        </p>
                      </div>
                      <span className="num text-[18px] text-ink">
                        {q.isBodyweight ? "BW" : `${q.totalKg} kg`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                onClick={startLiveStrength}
                disabled={queueItems.length === 0}
                className="mt-6 w-full bg-vermilion px-6 py-4 text-[13px] font-bold tracking-[0.16em] text-white uppercase transition-colors hover:bg-ink disabled:opacity-40"
              >
                Start Live Weight Workout
              </button>
              <p className="mt-2 font-mono text-[11px] text-graphite">
                Nothing is logged until you complete live sets and finish your workout.
              </p>
            </div>
          </div>
        )}

        {/* LIVE CARDIO ROUNDS */}
        {tab === "cardio" && (
          <div className="mt-8 grid gap-px bg-ink/15 sm:grid-cols-2 xl:grid-cols-3">
            {CARDIO_EXERCISES.map((c) => {
              const mins = durations[c.name] ?? c.defaultMin;
              const estKcal = Math.round(c.met * weight * (mins / 60));
              return (
                <div key={c.name} className="flex flex-col bg-paper p-5">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[16px] font-black uppercase">{c.name}</h3>
                      <span className="label shrink-0">{c.met} MET</span>
                    </div>
                    <p className="mt-1 text-[13px] text-graphite">{c.cue}</p>

                    <div className="mt-auto pt-4">
                      <div className="flex flex-wrap gap-1">
                        {[5, 10, 15, 20].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setDurations({ ...durations, [c.name]: m })}
                            className={`px-2 py-1 font-mono text-[12px] ${
                              mins === m ? "bg-ink text-paper" : "border border-ink/25"
                            }`}
                          >
                            {m}′
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] text-graphite">~{estKcal} kcal</span>
                        <button
                          type="button"
                          onClick={() => startLiveCardio(c)}
                          className="bg-vermilion px-4 py-2 text-[11px] font-bold tracking-[0.14em] text-white uppercase hover:bg-ink"
                        >
                          Start Live
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function WorkoutStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-ink/90 px-4 py-3">
      <p className="label !text-paper/60">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="num text-[clamp(1.4rem,3vw,2rem)] text-paper">{value}</span>
        <span className="label !text-paper/60">{unit}</span>
      </p>
    </div>
  );
}

function MiniStepper({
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
    <div className="border border-ink/25 bg-white px-3 py-1.5 text-center">
      <span className="label block">{label}</span>
      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - step))}
          className="h-6 w-6 font-bold text-graphite hover:text-vermilion"
        >
          −
        </button>
        <span className="w-8 font-mono text-[14px] font-bold">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + step))}
          className="h-6 w-6 font-bold text-graphite hover:text-vermilion"
        >
          +
        </button>
      </div>
    </div>
  );
}
