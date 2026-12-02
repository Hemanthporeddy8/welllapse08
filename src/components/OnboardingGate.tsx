"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  calculateAge,
  calculateBmi,
  getStrideMeters,
  PROFILE_EDITOR_EVENT,
  recommendStepTarget,
  saveUserProfile,
  useUserProfile,
  type FitnessGoal,
  type Sex,
  type StepTargetMode,
  type UserProfile,
} from "@/lib/profile";

const PUBLIC_COMPLIANCE_ROUTES = ["/privacy", "/delete-account"];

export default function OnboardingGate() {
  const pathname = usePathname();
  const { profile, hydrated } = useUserProfile();
  const [editorOpen, setEditorOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    const onOpen = () => {
      setSessionKey((k) => k + 1);
      setEditorOpen(true);
    };
    window.addEventListener(PROFILE_EDITOR_EVENT, onOpen);
    return () => window.removeEventListener(PROFILE_EDITOR_EVENT, onOpen);
  }, []);

  if (!hydrated) return null;

  const isComplianceRoute = PUBLIC_COMPLIANCE_ROUTES.some((r) => pathname.startsWith(r));
  const mustOnboard = !isComplianceRoute && profile === null;
  const open = mustOnboard || editorOpen;

  if (!open) return null;

  return (
    <ProfileModal
      key={`${mustOnboard ? "onboard" : "edit"}-${sessionKey}`}
      initial={profile ?? null}
      canDismiss={!mustOnboard}
      onClose={() => setEditorOpen(false)}
    />
  );
}

function ProfileModal({
  initial,
  canDismiss,
  onClose,
}: {
  initial: UserProfile | null;
  canDismiss: boolean;
  onClose: () => void;
}) {
  const [birthday, setBirthday] = useState(initial?.birthday ?? "1999-01-01");
  const [weightKg, setWeightKg] = useState(String(initial?.weightKg ?? 72));
  const [heightCm, setHeightCm] = useState(String(initial?.heightCm ?? 172));
  const [sex, setSex] = useState<Sex>(initial?.sex ?? "male");
  const [goal, setGoal] = useState<FitnessGoal>(initial?.goal ?? "maintain");
  const [stepTargetMode, setStepTargetMode] = useState<StepTargetMode>(
    initial?.stepTargetMode ?? "auto",
  );
  const [manualStepTarget, setManualStepTarget] = useState(
    String(initial?.manualStepTarget ?? 8000),
  );
  const [error, setError] = useState<string | null>(null);

  const w = Number(weightKg) || 70;
  const h = Number(heightCm) || 170;
  const age = calculateAge(birthday);
  const bmi = calculateBmi(w, h);
  const recommendedSteps = recommendStepTarget({
    birthday,
    weightKg: w,
    heightCm: h,
    goal,
  });
  const walkStride = getStrideMeters(h, "walk");

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!birthday) {
      setError("Please enter your birthday.");
      return;
    }
    const parsedWeight = Number(weightKg);
    const parsedHeight = Number(heightCm);
    if (!parsedWeight || parsedWeight < 25 || parsedWeight > 300) {
      setError("Enter a valid weight between 25 and 300 kg.");
      return;
    }
    if (!parsedHeight || parsedHeight < 100 || parsedHeight > 250) {
      setError("Enter a valid height between 100 and 250 cm.");
      return;
    }
    const parsedSteps = Number(manualStepTarget) || recommendedSteps;
    if (stepTargetMode === "manual" && (parsedSteps < 1000 || parsedSteps > 50000)) {
      setError("Manual step target must be between 1,000 and 50,000.");
      return;
    }

    saveUserProfile({
      birthday,
      weightKg: parsedWeight,
      heightCm: parsedHeight,
      sex,
      goal,
      stepTargetMode,
      manualStepTarget: stepTargetMode === "manual" ? parsedSteps : recommendedSteps,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/80 p-3 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="w-full max-w-[540px] border-2 border-ink bg-paper p-5 text-ink shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-ink/20 pb-4">
          <div>
            <p className="label text-vermilion">
              {canDismiss ? "Body Profile & Step Target" : "First-Time Setup · Private On-Device"}
            </p>
            <h2 className="mt-1.5 text-[clamp(1.5rem,4vw,2.1rem)] font-black uppercase leading-none tracking-[-0.03em]">
              {canDismiss ? "Update your stats" : "Set up your body stats"}
            </h2>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              className="label border border-ink/25 px-2.5 py-1.5 hover:bg-ink hover:!text-paper"
            >
              Close
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="label flex items-center justify-between">
                <span>Birthday</span>
                <span className="text-teal">{age} yrs</span>
              </span>
              <input
                type="date"
                value={birthday}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setBirthday(e.target.value)}
                className="mt-1.5 w-full border border-ink/30 bg-white/70 px-3 py-2.5 font-mono text-[14px] outline-none focus:border-vermilion"
              />
            </label>

            <label className="block">
              <span className="label">Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                min={25}
                max={300}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1.5 w-full border border-ink/30 bg-white/70 px-3 py-2.5 font-mono text-[14px] outline-none focus:border-vermilion"
              />
            </label>

            <label className="block">
              <span className="label">Height (cm)</span>
              <input
                type="number"
                min={100}
                max={250}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1.5 w-full border border-ink/30 bg-white/70 px-3 py-2.5 font-mono text-[14px] outline-none focus:border-vermilion"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="label">Sex</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(["male", "female", "other"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSex(s)}
                    className={`py-2 font-mono text-[11px] uppercase tracking-[0.12em] ${
                      sex === s ? "bg-ink text-paper" : "border border-ink/25 hover:bg-ink/10"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="label">Goal</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "lose", label: "Lose Fat" },
                    { id: "maintain", label: "Active" },
                    { id: "endurance", label: "Endurance" },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGoal(g.id)}
                    className={`py-2 font-mono text-[10px] uppercase tracking-[0.08em] ${
                      goal === g.id
                        ? "bg-vermilion text-white"
                        : "border border-ink/25 hover:bg-ink/10"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border border-ink/20 bg-stock/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="label">Daily Step Counter Target</p>
                <p className="mt-1 font-mono text-[12px] text-graphite">
                  BMI {bmi.toFixed(1)} · Stride {walkStride.toFixed(2)} m · Recommended{" "}
                  <strong className="text-ink">{recommendedSteps.toLocaleString()}</strong> steps
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setStepTargetMode("auto")}
                  className={`px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                    stepTargetMode === "auto"
                      ? "bg-teal text-paper"
                      : "border border-ink/25 bg-paper hover:bg-ink/10"
                  }`}
                >
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStepTargetMode("manual");
                    if (!initial?.manualStepTarget) {
                      setManualStepTarget(String(recommendedSteps));
                    }
                  }}
                  className={`px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                    stepTargetMode === "manual"
                      ? "bg-teal text-paper"
                      : "border border-ink/25 bg-paper hover:bg-ink/10"
                  }`}
                >
                  Manual
                </button>
              </div>
            </div>

            {stepTargetMode === "manual" && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {[5000, 7500, 10000, 12000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setManualStepTarget(String(preset))}
                      className={`px-2.5 py-1 font-mono text-[11px] ${
                        Number(manualStepTarget) === preset
                          ? "bg-ink text-paper"
                          : "border border-ink/25 bg-paper"
                      }`}
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  step={500}
                  min={1000}
                  max={50000}
                  value={manualStepTarget}
                  onChange={(e) => setManualStepTarget(e.target.value)}
                  className="w-full border border-ink/30 bg-white/80 px-3 py-2 font-mono text-[14px] outline-none focus:border-teal"
                  placeholder="Custom daily steps (e.g. 9000)"
                />
              </div>
            )}
          </div>

          {error && (
            <p className="font-mono text-[12px] text-vermilion">{error}</p>
          )}

          <button
            type="submit"
            className="w-full bg-ink px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.14em] text-paper transition-colors hover:bg-vermilion"
          >
            {canDismiss ? "Save Profile & Step Target" : "Save & Start Tracking →"}
          </button>
        </form>
      </div>
    </div>
  );
}
