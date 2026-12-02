"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import BodyTypeSvg from "@/components/BodyTypeSvg";
import { api, todayKey } from "@/lib/client";
import {
  BODY_TYPES,
  calculateAge,
  calculateBmi,
  cmToFeetInches,
  feetInchesToCm,
  generateWorkoutPlan,
  getStrideMeters,
  PROFILE_EDITOR_EVENT,
  recommendStepTarget,
  saveUserProfile,
  scanBodyTypeFromPhoto,
  useUserProfile,
  type BodyType,
  type FitnessGoal,
  type Sex,
  type StepTargetMode,
  type UserProfile,
} from "@/lib/profile";

const PUBLIC_COMPLIANCE_ROUTES = ["/privacy", "/delete-account"];

async function compressPhoto(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image"));
    el.src = rawUrl;
  });

  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.85);
}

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
  const initialCm = initial?.heightCm ?? 172;
  const initialFtIn = cmToFeetInches(initialCm);

  const [name, setName] = useState(initial?.name ?? "");
  const [birthday, setBirthday] = useState(initial?.birthday ?? "1999-01-01");
  const [weightKg, setWeightKg] = useState(String(initial?.weightKg ?? 72));
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("ft");
  const [heightCm, setHeightCm] = useState(String(initialCm));
  const [heightFeet, setHeightFeet] = useState(String(initialFtIn.feet));
  const [heightInches, setHeightInches] = useState(String(initialFtIn.inches));
  const [sex, setSex] = useState<Sex>(initial?.sex ?? "male");
  const [goal, setGoal] = useState<FitnessGoal>(initial?.goal ?? "maintain");
  const [bodyType, setBodyType] = useState<BodyType>(initial?.bodyType ?? "mesomorph");
  const [stepTargetMode, setStepTargetMode] = useState<StepTargetMode>(
    initial?.stepTargetMode ?? "auto",
  );
  const [manualStepTarget, setManualStepTarget] = useState(
    String(initial?.manualStepTarget ?? 8000),
  );

  const [day1Photo, setDay1Photo] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedCm =
    heightUnit === "ft"
      ? feetInchesToCm(Number(heightFeet) || 0, Number(heightInches) || 0)
      : Number(heightCm) || 0;

  const w = Number(weightKg) || 70;
  const h = resolvedCm >= 100 && resolvedCm <= 250 ? resolvedCm : 170;
  const ftInPreview = cmToFeetInches(h);
  const age = calculateAge(birthday);
  const bmi = calculateBmi(w, h);
  const recommendedSteps = recommendStepTarget({
    birthday,
    weightKg: w,
    heightCm: h,
    goal,
    bodyType,
  });
  const walkStride = getStrideMeters(h, "walk");

  const previewPlan = generateWorkoutPlan({
    name,
    birthday,
    weightKg: w,
    heightCm: h,
    sex,
    goal,
    bodyType,
    stepTargetMode,
    manualStepTarget: stepTargetMode === "manual" ? Number(manualStepTarget) || recommendedSteps : recommendedSteps,
    updatedAt: "",
  });

  function switchHeightUnit(next: "cm" | "ft") {
    if (next === heightUnit) return;
    if (next === "ft") {
      const converted = cmToFeetInches(Number(heightCm) || 172);
      setHeightFeet(String(converted.feet));
      setHeightInches(String(converted.inches));
    } else {
      const convertedCm = feetInchesToCm(Number(heightFeet) || 5, Number(heightInches) || 8);
      setHeightCm(String(convertedCm));
    }
    setHeightUnit(next);
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setScanning(true);
    try {
      const compressed = await compressPhoto(file);
      setDay1Photo(compressed);
      const scan = await scanBodyTypeFromPhoto(compressed, bmi);
      setBodyType(scan.bodyType);
      setScanSummary(scan.summary);
    } catch {
      setError("Could not read that photo. Try another full-body photo.");
    } finally {
      setScanning(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!birthday) {
      setError("Please enter your birthday.");
      return;
    }
    const parsedWeight = Number(weightKg);
    if (!parsedWeight || parsedWeight < 25 || parsedWeight > 300) {
      setError("Enter a valid weight between 25 and 300 kg.");
      return;
    }
    if (!resolvedCm || resolvedCm < 100 || resolvedCm > 250) {
      setError("Enter a valid height (100–250 cm or 3ft 4in – 8ft 2in).");
      return;
    }
    const parsedSteps = Number(manualStepTarget) || recommendedSteps;
    if (stepTargetMode === "manual" && (parsedSteps < 1000 || parsedSteps > 50000)) {
      setError("Manual step target must be between 1,000 and 50,000.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (day1Photo) {
        const bodyLabel = BODY_TYPES.find((b) => b.id === bodyType)?.title ?? bodyType;
        await api.addCheckin({
          day: todayKey(),
          photo: day1Photo,
          weightKg: parsedWeight,
          notes: `Day 1 frame · ${bodyLabel}`,
        });
      }

      saveUserProfile({
        name: name.trim(),
        birthday,
        weightKg: parsedWeight,
        heightCm: resolvedCm,
        sex,
        goal,
        bodyType,
        stepTargetMode,
        manualStepTarget: stepTargetMode === "manual" ? parsedSteps : recommendedSteps,
      });
      onClose();
    } catch {
      setError("Could not save setup. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-ink/80 p-2.5 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="max-h-[92vh] w-full max-w-[600px] overflow-y-auto border-2 border-ink bg-paper p-5 text-ink shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-ink/20 pb-4">
          <div>
            <p className="label text-vermilion">
              {canDismiss ? "Body Profile & Step Target" : "First-Time Setup · Private On-Device"}
            </p>
            <h2 className="mt-1.5 text-[clamp(1.4rem,4vw,2rem)] font-black uppercase leading-none tracking-[-0.03em]">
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

        <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
          {/* 1. Name first */}
          <label className="block">
            <span className="label">Your Name</span>
            <input
              type="text"
              value={name}
              maxLength={60}
              placeholder="Enter your name"
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full border border-ink/30 bg-white/70 px-3 py-2.5 font-sans text-[15px] font-medium outline-none focus:border-vermilion"
            />
          </label>

          {/* 2. Birthday & Weight */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          </div>

          {/* 3. Height (ft/in + cm) */}
          <div>
            <div className="flex items-center justify-between">
              <span className="label">
                Height (
                {heightUnit === "ft"
                  ? `${resolvedCm || "—"} cm`
                  : `${ftInPreview.feet}′ ${ftInPreview.inches}″`}
                )
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => switchHeightUnit("ft")}
                  className={`px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                    heightUnit === "ft"
                      ? "bg-ink text-paper"
                      : "border border-ink/25 bg-paper hover:bg-ink/10"
                  }`}
                >
                  ft / in
                </button>
                <button
                  type="button"
                  onClick={() => switchHeightUnit("cm")}
                  className={`px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                    heightUnit === "cm"
                      ? "bg-ink text-paper"
                      : "border border-ink/25 bg-paper hover:bg-ink/10"
                  }`}
                >
                  cm
                </button>
              </div>
            </div>

            {heightUnit === "ft" ? (
              <div className="mt-1.5 grid grid-cols-2 gap-3">
                <div className="flex items-center border border-ink/30 bg-white/70 px-3 py-2">
                  <input
                    type="number"
                    min={3}
                    max={8}
                    value={heightFeet}
                    onChange={(e) => setHeightFeet(e.target.value)}
                    aria-label="Height feet"
                    className="w-full bg-transparent font-mono text-[14px] outline-none"
                  />
                  <span className="label ml-2">ft</span>
                </div>
                <div className="flex items-center border border-ink/30 bg-white/70 px-3 py-2">
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={heightInches}
                    onChange={(e) => setHeightInches(e.target.value)}
                    aria-label="Height inches"
                    className="w-full bg-transparent font-mono text-[14px] outline-none"
                  />
                  <span className="label ml-2">in</span>
                </div>
              </div>
            ) : (
              <div className="mt-1.5 flex items-center border border-ink/30 bg-white/70 px-3 py-2">
                <input
                  type="number"
                  min={100}
                  max={250}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  aria-label="Height centimeters"
                  className="w-full bg-transparent font-mono text-[14px] outline-none"
                />
                <span className="label ml-2">cm</span>
              </div>
            )}
          </div>

          {/* 4. Sex & Goal */}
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

          {/* 5. Full-body photo scan -> Day 1 Frame */}
          <div className="border border-ink/25 bg-white/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="label text-vermilion">Full-Body Scan · Day 1 Photo</p>
                <p className="mt-1 text-[13px] text-graphite">
                  Upload or snap a full-body photo to scan your frame &amp; save it as your Day 1 frame.
                </p>
              </div>
              <label className="cursor-pointer bg-ink px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-paper transition-colors hover:bg-vermilion">
                {scanning ? "Scanning…" : day1Photo ? "Retake / Change" : "Add Full-Body Photo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoPick(e)}
                  className="hidden"
                />
              </label>
            </div>

            {day1Photo && (
              <div className="mt-3 flex items-center gap-3 border-t border-ink/15 pt-3">
                <img
                  src={day1Photo}
                  alt="Day 1 full-body preview"
                  className="h-24 w-18 shrink-0 border border-ink/30 object-cover"
                />
                <div className="min-w-0">
                  <p className="label text-teal">Saved as Day 1 check-in on submit</p>
                  {scanSummary && (
                    <p className="mt-1 font-mono text-[11px] text-ink">{scanSummary}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 6. Visual Body Type Selector */}
          <div>
            <div className="flex items-center justify-between">
              <span className="label">Select Body Type (or confirm scan)</span>
              <span className="font-mono text-[11px] text-graphite">
                {BODY_TYPES.find((b) => b.id === bodyType)?.title}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BODY_TYPES.map((bt) => {
                const selected = bodyType === bt.id;
                return (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() => setBodyType(bt.id)}
                    className={`flex flex-col border p-2 text-left transition-colors ${
                      selected
                        ? "border-2 border-vermilion bg-white"
                        : "border-ink/25 bg-white/40 hover:border-ink"
                    }`}
                  >
                    <BodyTypeSvg type={bt.id} active={selected} />
                    <span className="mt-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-ink">
                      {bt.title}
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-graphite">
                      {bt.tag}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-graphite">
              {BODY_TYPES.find((b) => b.id === bodyType)?.desc}
            </p>
          </div>

          {/* 7. Auto-created Daily Steps + Workout Plan */}
          <div className="border border-ink/20 bg-stock/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="label">Auto-Created Steps &amp; Plan</p>
                <p className="mt-1 font-mono text-[12px] text-graphite">
                  BMI {bmi.toFixed(1)} · Stride {walkStride.toFixed(2)} m · Recommended{" "}
                  <strong className="text-ink">{recommendedSteps.toLocaleString()}</strong> steps/day
                </p>
                <p className="mt-1 font-mono text-[11px] text-teal">
                  Plan: {previewPlan.title} ({previewPlan.cardio.length} cardio ·{" "}
                  {previewPlan.lifts.length} lifts)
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

          {error && <p className="font-mono text-[12px] text-vermilion">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-ink px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.14em] text-paper transition-colors hover:bg-vermilion disabled:opacity-50"
          >
            {saving
              ? "Saving Day 1 & Plan…"
              : canDismiss
                ? "Save Profile & Plan"
                : "Save & Generate My Plan →"}
          </button>
        </form>
      </div>
    </div>
  );
}
