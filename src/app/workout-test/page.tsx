"use client";

import Link from "next/link";
import { useState } from "react";
import WorkoutScene from "@/components/WorkoutScene";
import {
  STRENGTH_EXERCISES,
  WORKOUT_VARIATIONS,
  emptyPlates,
} from "@/lib/workout-data";

export default function WorkoutTestPage() {
  const [selectedName, setSelectedName] = useState(STRENGTH_EXERCISES[0].name);
  const [variationId, setVariationId] = useState(WORKOUT_VARIATIONS[0].id);
  const [weighted, setWeighted] = useState(true);
  const [paused, setPaused] = useState(false);

  const exercise =
    STRENGTH_EXERCISES.find((e) => e.name === selectedName) ?? STRENGTH_EXERCISES[0];
  const variation =
    WORKOUT_VARIATIONS.find((v) => v.id === variationId) ?? WORKOUT_VARIATIONS[0];
  const plates = { ...emptyPlates(), ...exercise.defaultPlates };

  return (
    <main className="min-h-screen overflow-x-clip bg-ink pb-28 text-paper">
      <div className="mx-auto max-w-[1400px] px-5 pt-8 md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
          <div>
            <p className="label !text-vermilion">Workout Lab · 10 Workouts × 10 Variations</p>
            <h1 className="mt-1 text-2xl font-black uppercase">
              3D Form &amp; Variation Selector
            </h1>
          </div>
          <Link
            href="/workout"
            className="border border-white/25 px-3 py-1.5 font-mono text-[11px] uppercase hover:border-white"
          >
            ← Back to /workout
          </Link>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[400px_1fr]">
          {/* 3D Preview Stage */}
          <div className="flex flex-col gap-3">
            <div className="h-[340px] w-full overflow-hidden border border-white/20 bg-[#13161c]">
              <WorkoutScene
                kind={exercise.kind}
                paused={paused}
                barKg={exercise.defaultBarKg}
                plates={plates}
                speedMul={variation.speedMul}
                pauseBottom={variation.pauseBottom}
                weighted={weighted && !exercise.isBodyweight}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="border border-white/30 px-4 py-2 font-mono text-[11px] uppercase hover:bg-white/10"
              >
                {paused ? "Resume 3D" : "Pause 3D"}
              </button>
              <button
                type="button"
                onClick={() => setWeighted((w) => !w)}
                className={`border px-4 py-2 font-mono text-[11px] uppercase ${
                  weighted && !exercise.isBodyweight
                    ? "border-vermilion bg-vermilion text-white"
                    : "border-white/30 text-paper/80"
                }`}
              >
                {weighted && !exercise.isBodyweight ? "Weighted" : "Bodyweight (0 kg)"}
              </button>
            </div>

            <div className="border border-white/15 bg-white/5 p-3">
              <p className="font-mono text-[11px] text-amber-300 uppercase">
                {exercise.name} · {variation.label}
              </p>
              <p className="mt-1 text-[13px] text-paper/80">{exercise.cue}</p>
              <p className="mt-1 font-mono text-[11px] text-paper/55">{variation.tempoNote}</p>
            </div>
          </div>

          {/* 10 Workouts & 10 Variations */}
          <div className="space-y-6">
            <div>
              <p className="label !text-paper/60">10 Workouts</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {STRENGTH_EXERCISES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => setSelectedName(ex.name)}
                    className={`border px-3 py-2.5 text-left font-mono text-[11px] uppercase ${
                      selectedName === ex.name
                        ? "border-vermilion bg-vermilion/25 text-white"
                        : "border-white/15 bg-white/5 text-paper/75 hover:border-white/40"
                    }`}
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="label !text-paper/60">10 Variations</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {WORKOUT_VARIATIONS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariationId(v.id)}
                    className={`border px-3 py-2.5 text-left font-mono text-[10px] uppercase ${
                      variationId === v.id
                        ? "border-teal bg-teal/25 text-white"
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
      </div>
    </main>
  );
}
