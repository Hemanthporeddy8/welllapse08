"use client";

import { useSyncExternalStore } from "react";

export type ProPlanId = "monthly" | "yearly" | "lifetime";

export type ProPlan = {
  id: ProPlanId;
  title: string;
  priceInr: number;
  priceUsd: string;
  billing: string;
  sku: string;
  badge?: string;
  perks: string[];
};

export const PRO_PLANS: ProPlan[] = [
  {
    id: "monthly",
    title: "Welllapse Pro Monthly",
    priceInr: 149,
    priceUsd: "$1.99",
    billing: "per month",
    sku: "welllapse_pro_monthly",
    perks: [
      "Unlimited AI Food Calorie Scans",
      "Full Guided Temple Yoga & Meditation Packs",
      "30-Day Body Timelapse Export & Cloud Backup",
      "Ad-free experience across all tabs",
    ],
  },
  {
    id: "yearly",
    title: "Welllapse Pro Yearly",
    priceInr: 899,
    priceUsd: "$9.99",
    billing: "per year (save 50%)",
    sku: "welllapse_pro_yearly",
    badge: "Best Value",
    perks: [
      "Everything in Pro Monthly for 12 months",
      "Custom Voiceover Studio & Soundscape Mixer",
      "Advanced Plate & Volume Progression History",
      "Priority cloud sync across devices",
    ],
  },
  {
    id: "lifetime",
    title: "Lifetime Sanctuary Pass",
    priceInr: 1499,
    priceUsd: "$17.99",
    billing: "one-time unlock",
    sku: "welllapse_pro_lifetime",
    perks: [
      "Pay once, keep all Pro tools permanently",
      "All future workout & temple modules included",
      "No recurring subscription charges",
    ],
  },
];

export type ProState = {
  tier: "free" | ProPlanId;
  rewardUnlockUntilMs: number;
  rewardPassActive: boolean;
  bonusScans: number;
  rewardAdsWatched: number;
};

const STORAGE_KEY = "welllapse:pro-state-v1";
export const PRO_UPDATED_EVENT = "welllapse:pro-updated";

const DEFAULT_STATE: ProState = {
  tier: "free",
  rewardUnlockUntilMs: 0,
  rewardPassActive: false,
  bonusScans: 0,
  rewardAdsWatched: 0,
};

let cachedRaw: string | null = null;
let cachedParsed: ProState = DEFAULT_STATE;

function subscribePro(cb: () => void) {
  window.addEventListener(PRO_UPDATED_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PRO_UPDATED_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function getSnapshot(): ProState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_STATE;
      return cachedParsed;
    }
    const p = JSON.parse(raw) as Partial<ProState>;
    const rewardUnlockUntilMs =
      typeof p.rewardUnlockUntilMs === "number" ? p.rewardUnlockUntilMs : 0;
    const rewardPassActive = rewardUnlockUntilMs > Date.now();
    cachedParsed = {
      tier: p.tier === "monthly" || p.tier === "yearly" || p.tier === "lifetime" ? p.tier : "free",
      rewardUnlockUntilMs,
      rewardPassActive,
      bonusScans: typeof p.bonusScans === "number" ? p.bonusScans : 0,
      rewardAdsWatched: typeof p.rewardAdsWatched === "number" ? p.rewardAdsWatched : 0,
    };
    return cachedParsed;
  } catch {
    return DEFAULT_STATE;
  }
}

function getServerSnapshot(): ProState {
  return DEFAULT_STATE;
}

function writeState(next: ProState) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    cachedRaw = raw;
    cachedParsed = next;
    localStorage.setItem(STORAGE_KEY, raw);
    window.dispatchEvent(new CustomEvent(PRO_UPDATED_EVENT));
  } catch {
    // ignore storage limits
  }
}

export function useProAccess() {
  const state = useSyncExternalStore(subscribePro, getSnapshot, getServerSnapshot);
  const isPaidSubscriber = state.tier !== "free";
  return {
    ...state,
    isPro: isPaidSubscriber || state.rewardPassActive,
    isPaidSubscriber,
  };
}

export function grantRewardPass24h(): void {
  const cur = getSnapshot();
  writeState({
    ...cur,
    rewardUnlockUntilMs: Date.now() + 24 * 60 * 60 * 1000,
    rewardPassActive: true,
    bonusScans: cur.bonusScans + 5,
    rewardAdsWatched: cur.rewardAdsWatched + 1,
  });
}

export function recordPurchasedPlan(planId: ProPlanId): void {
  const cur = getSnapshot();
  writeState({
    ...cur,
    tier: planId,
  });
}

export function resetToFreeTier(): void {
  writeState(DEFAULT_STATE);
}
