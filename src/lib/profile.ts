import { useSyncExternalStore } from "react";

export type Sex = "male" | "female" | "other";
export type FitnessGoal = "lose" | "maintain" | "endurance";
export type StepTargetMode = "auto" | "manual";
export type BodyType = "ectomorph" | "mesomorph" | "endomorph" | "recomp";

export type UserProfile = {
  name: string;
  birthday: string; // YYYY-MM-DD
  weightKg: number;
  heightCm: number;
  sex: Sex;
  goal: FitnessGoal;
  bodyType: BodyType;
  stepTargetMode: StepTargetMode;
  manualStepTarget: number;
  updatedAt: string;
};

export const BODY_TYPES: {
  id: BodyType;
  title: string;
  tag: string;
  desc: string;
  stepOffset: number;
}[] = [
  {
    id: "ectomorph",
    title: "Lean Frame",
    tag: "Ectomorph",
    desc: "Narrow shoulders & waist, fast metabolism. Focus on heavy lifts + steady daily steps.",
    stepOffset: -500,
  },
  {
    id: "mesomorph",
    title: "Athletic Frame",
    tag: "Mesomorph",
    desc: "Balanced shoulders & taper. Focus on mixed strength, running, and conditioning.",
    stepOffset: 500,
  },
  {
    id: "recomp",
    title: "Midsection Focus",
    tag: "Recomp",
    desc: "Moderate frame carrying extra waist weight. Focus on high-step walks + compound lifts.",
    stepOffset: 1000,
  },
  {
    id: "endomorph",
    title: "Solid Frame",
    tag: "Endomorph",
    desc: "Broader build & higher mass. Focus on high-output daily steps + low-impact cardio.",
    stepOffset: 1500,
  },
];

const PROFILE_KEY = "welllapse:user-profile";
export const PROFILE_UPDATED_EVENT = "welllapse:profile-updated";
export const PROFILE_EDITOR_EVENT = "welllapse:open-profile-editor";

let cachedRaw: string | null | undefined;
let cachedProfile: UserProfile | null = null;

function isBodyType(v: unknown): v is BodyType {
  return v === "ectomorph" || v === "mesomorph" || v === "endomorph" || v === "recomp";
}

function readSnapshot(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw === cachedRaw) return cachedProfile;
    cachedRaw = raw;
    if (!raw) {
      cachedProfile = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (
      typeof parsed.birthday !== "string" ||
      typeof parsed.weightKg !== "number" ||
      typeof parsed.heightCm !== "number"
    ) {
      cachedProfile = null;
      return null;
    }
    cachedProfile = {
      name: typeof parsed.name === "string" ? parsed.name : "",
      birthday: parsed.birthday,
      weightKg: parsed.weightKg,
      heightCm: parsed.heightCm,
      sex: parsed.sex === "female" || parsed.sex === "other" ? parsed.sex : "male",
      goal:
        parsed.goal === "lose" || parsed.goal === "endurance" ? parsed.goal : "maintain",
      bodyType: isBodyType(parsed.bodyType) ? parsed.bodyType : "mesomorph",
      stepTargetMode: parsed.stepTargetMode === "manual" ? "manual" : "auto",
      manualStepTarget:
        typeof parsed.manualStepTarget === "number" && parsed.manualStepTarget >= 1000
          ? Math.round(parsed.manualStepTarget)
          : 8000,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
    return cachedProfile;
  } catch {
    cachedRaw = null;
    cachedProfile = null;
    return null;
  }
}

function subscribeProfile(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROFILE_KEY || e.key === null) cb();
  };
  window.addEventListener(PROFILE_UPDATED_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PROFILE_UPDATED_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function saveUserProfile(profile: Omit<UserProfile, "updatedAt">): UserProfile {
  const full: UserProfile = {
    ...profile,
    name: String(profile.name ?? "").trim().slice(0, 60),
    weightKg: Math.max(25, Math.min(300, Number(profile.weightKg) || 70)),
    heightCm: Math.max(100, Math.min(250, Math.round(Number(profile.heightCm) || 170))),
    bodyType: isBodyType(profile.bodyType) ? profile.bodyType : "mesomorph",
    manualStepTarget: Math.max(
      1000,
      Math.min(50000, Math.round(Number(profile.manualStepTarget) || 8000)),
    ),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    const raw = JSON.stringify(full);
    cachedRaw = raw;
    cachedProfile = full;
    localStorage.setItem(PROFILE_KEY, raw);
    window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT));
  }
  return full;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

export function clearUserProfile(): void {
  if (typeof window !== "undefined") {
    cachedRaw = null;
    cachedProfile = null;
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem("welllapse:active-walk");
    window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT));
  }
}

export function openProfileEditor(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROFILE_EDITOR_EVENT));
  }
}

export function useUserProfile(): {
  profile: UserProfile | null | undefined;
  hydrated: boolean;
} {
  const profile = useSyncExternalStore<UserProfile | null | undefined>(
    subscribeProfile,
    () => readSnapshot(),
    () => undefined,
  );
  return {
    profile,
    hydrated: profile !== undefined,
  };
}

export function calculateAge(birthday: string): number {
  if (!birthday) return 25;
  const [y, m, d] = birthday.split("-").map(Number);
  if (!y || !m || !d) return 25;
  const now = new Date();
  let age = now.getFullYear() - y;
  const monthDiff = now.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d)) {
    age -= 1;
  }
  return Math.max(10, Math.min(110, age));
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  const hM = Math.max(1, heightCm) / 100;
  return weightKg / (hM * hM);
}

/**
 * Recommends a daily step goal (rounded to 500) from age, BMI, body type, and goal.
 */
export function recommendStepTarget(input: {
  birthday: string;
  weightKg: number;
  heightCm: number;
  goal: FitnessGoal;
  bodyType?: BodyType;
}): number {
  const age = calculateAge(input.birthday);
  const bmi = calculateBmi(input.weightKg, input.heightCm);

  let steps = 8000;

  if (input.goal === "lose") steps += 2000;
  else if (input.goal === "endurance") steps += 3000;

  const bt = BODY_TYPES.find((b) => b.id === input.bodyType);
  if (bt) steps += bt.stepOffset;

  if (age < 30) steps += 500;
  else if (age >= 60) steps -= 1500;
  else if (age >= 45) steps -= 500;

  if (bmi >= 32) steps -= 1500;
  else if (bmi >= 27) steps -= 500;

  const clamped = Math.max(5000, Math.min(15000, steps));
  return Math.round(clamped / 500) * 500;
}

export function getEffectiveStepTarget(profile: UserProfile | null | undefined): number {
  if (!profile) return 8000;
  if (profile.stepTargetMode === "manual") {
    return profile.manualStepTarget;
  }
  return recommendStepTarget(profile);
}

export function getStrideMeters(
  heightCm: number | undefined,
  mode: "walk" | "run" | "terrace",
): number {
  const hM = heightCm && heightCm > 100 ? heightCm / 100 : 1.72;
  return mode === "run" ? hM * 0.65 : hM * 0.415;
}

/**
 * Estimates body type on-device using full-body edge width proportions (shoulders vs waist) + BMI.
 */
export async function scanBodyTypeFromPhoto(
  dataUrl: string,
  bmi: number,
): Promise<{ bodyType: BodyType; ratio: number; summary: string }> {
  let ratio = 1.05;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = dataUrl;
    });

    const w = 96;
    const h = 128;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);

      const bandWidth = (yStart: number, yEnd: number) => {
        let sumSpan = 0;
        let rows = 0;
        for (let y = yStart; y < yEnd; y++) {
          let left = w;
          let right = 0;
          for (let x = 2; x < w - 2; x++) {
            const idx = (y * w + x) * 4;
            const prevIdx = (y * w + (x - 1)) * 4;
            const lum = 0.3 * data[idx] + 0.59 * data[idx + 1] + 0.11 * data[idx + 2];
            const prevLum =
              0.3 * data[prevIdx] + 0.59 * data[prevIdx + 1] + 0.11 * data[prevIdx + 2];
            if (Math.abs(lum - prevLum) > 16) {
              if (x < left) left = x;
              if (x > right) right = x;
            }
          }
          if (right > left + 8) {
            sumSpan += right - left;
            rows += 1;
          }
        }
        return rows > 0 ? sumSpan / rows : 32;
      };

      const upperSpan = bandWidth(Math.round(h * 0.25), Math.round(h * 0.38));
      const midSpan = bandWidth(Math.round(h * 0.44), Math.round(h * 0.58));
      ratio = Number((upperSpan / Math.max(10, midSpan)).toFixed(2));
    }
  } catch {
    // Fallback cleanly to BMI heuristic if image decode fails
  }

  let bodyType: BodyType;
  if (bmi < 19.8) {
    bodyType = "ectomorph";
  } else if (bmi >= 26.5) {
    bodyType = ratio >= 1.15 ? "recomp" : "endomorph";
  } else if (ratio >= 1.12 && bmi >= 20.5 && bmi <= 25.8) {
    bodyType = "mesomorph";
  } else if (ratio < 1.0 && bmi >= 22) {
    bodyType = "recomp";
  } else {
    bodyType = bmi < 21.5 ? "ectomorph" : "mesomorph";
  }

  const label = BODY_TYPES.find((b) => b.id === bodyType)?.title ?? "Athletic Frame";
  return {
    bodyType,
    ratio,
    summary: `Scan complete (BMI ${bmi.toFixed(1)}, torso ratio ${ratio.toFixed(2)}) — suggested: ${label}`,
  };
}

export type WorkoutPlan = {
  title: string;
  focus: string;
  dailySteps: number;
  activityMode: "walk" | "run" | "terrace";
  cardio: { name: string; minutes: number; met: number }[];
  lifts: { name: string; sets: number; reps: number; kg: number }[];
};

export function generateWorkoutPlan(profile: UserProfile | null | undefined): WorkoutPlan {
  const bt: BodyType = profile?.bodyType ?? "mesomorph";
  const goal: FitnessGoal = profile?.goal ?? "maintain";
  const weight = profile?.weightKg ?? 72;
  const dailySteps = getEffectiveStepTarget(profile);
  const scaleFactor = Math.max(0.65, Math.min(1.15, weight / 75));
  const round2_5 = (n: number) => Math.max(5, Math.round((n * scaleFactor) / 2.5) * 2.5);

  if (bt === "ectomorph") {
    return {
      title: "Lean Strength & Steady Steps",
      focus: "Prioritize clean barbell/dumbbell form with steady walking to build lean mass.",
      dailySteps,
      activityMode: "walk",
      cardio: [{ name: "Jumping Jacks", minutes: 5, met: 8.0 }],
      lifts: [
        { name: "Back Squat", sets: 3, reps: 8, kg: round2_5(25) },
        { name: "Bench Press", sets: 3, reps: 8, kg: round2_5(20) },
        { name: "Bent-Over Row", sets: 3, reps: 10, kg: round2_5(15) },
      ],
    };
  }

  if (bt === "endomorph") {
    return {
      title: "High-Output Burn & Joint-Safe Conditioning",
      focus: "Hit your daily step target first, then pair brisk rounds with full-body strength.",
      dailySteps,
      activityMode: "walk",
      cardio: [
        { name: "Jumping Jacks", minutes: 10, met: 8.0 },
        { name: "Mountain Climbers", minutes: 8, met: 8.0 },
      ],
      lifts: [
        { name: "Deadlift", sets: 3, reps: 6, kg: round2_5(30) },
        { name: "Overhead Press", sets: 3, reps: 8, kg: round2_5(15) },
        { name: "Plank", sets: 3, reps: 1, kg: 0 },
      ],
    };
  }

  if (bt === "recomp") {
    return {
      title: "Core Recomp & Metabolic Circuit",
      focus: "Combine daily movement with controlled lifts to build strength and trim waist.",
      dailySteps,
      activityMode: goal === "endurance" ? "run" : "walk",
      cardio: [
        { name: "High Knees", minutes: 8, met: 8.5 },
        { name: "Mountain Climbers", minutes: 8, met: 8.0 },
      ],
      lifts: [
        { name: "Back Squat", sets: 3, reps: 8, kg: round2_5(25) },
        { name: "Bent-Over Row", sets: 3, reps: 10, kg: round2_5(20) },
        { name: "Plank", sets: 3, reps: 1, kg: 0 },
      ],
    };
  }

  // mesomorph
  return {
    title: goal === "endurance" ? "Athletic Conditioning & Run" : "Athletic Strength & Pace",
    focus: "Balanced walking/running volume paired with realistic progressive lifts.",
    dailySteps,
    activityMode: goal === "lose" || goal === "endurance" ? "run" : "walk",
    cardio: [
      { name: "Jump Rope", minutes: 8, met: 11.0 },
      { name: "Burpees", minutes: 6, met: 9.5 },
    ],
    lifts: [
      { name: "Back Squat", sets: 3, reps: 8, kg: round2_5(30) },
      { name: "Deadlift", sets: 3, reps: 6, kg: round2_5(35) },
      { name: "Bench Press", sets: 3, reps: 8, kg: round2_5(25) },
    ],
  };
}
