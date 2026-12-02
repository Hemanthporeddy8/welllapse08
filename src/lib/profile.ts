import { useSyncExternalStore } from "react";

export type Sex = "male" | "female" | "other";
export type FitnessGoal = "lose" | "maintain" | "endurance";
export type StepTargetMode = "auto" | "manual";

export type UserProfile = {
  name: string;
  birthday: string; // YYYY-MM-DD
  weightKg: number;
  heightCm: number;
  sex: Sex;
  goal: FitnessGoal;
  stepTargetMode: StepTargetMode;
  manualStepTarget: number;
  updatedAt: string;
};

const PROFILE_KEY = "welllapse:user-profile";
export const PROFILE_UPDATED_EVENT = "welllapse:profile-updated";
export const PROFILE_EDITOR_EVENT = "welllapse:open-profile-editor";

let cachedRaw: string | null | undefined;
let cachedProfile: UserProfile | null = null;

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
 * Recommends a daily step goal (rounded to 500) from age, BMI, and fitness goal.
 */
export function recommendStepTarget(input: {
  birthday: string;
  weightKg: number;
  heightCm: number;
  goal: FitnessGoal;
}): number {
  const age = calculateAge(input.birthday);
  const bmi = calculateBmi(input.weightKg, input.heightCm);

  let steps = 8000;

  if (input.goal === "lose") steps += 2000;
  else if (input.goal === "endurance") steps += 3000;

  if (age < 30) steps += 500;
  else if (age >= 60) steps -= 1500;
  else if (age >= 45) steps -= 500;

  // Joint-friendly ramp when BMI is elevated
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
