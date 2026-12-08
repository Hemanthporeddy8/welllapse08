"use client";

import Link from "next/link";
import { useState } from "react";
import {
  PRO_PLANS,
  grantRewardPass24h,
  recordPurchasedPlan,
  resetToFreeTier,
  useProAccess,
  type ProPlan,
} from "@/lib/monetization";
import { isNativeApp, triggerNativePlayBilling } from "@/lib/native";

export default function ProPage() {
  const access = useProAccess();
  const [notice, setNotice] = useState<string | null>(null);
  const [adRunning, setAdRunning] = useState(false);

  function handleSelectPlan(plan: ProPlan) {
    setNotice(null);
    if (isNativeApp()) {
      const opened = triggerNativePlayBilling(plan.sku);
      if (opened) {
        setNotice(
          `Opened Play Store subscription flow for ${plan.title} (${plan.sku}).`,
        );
        return;
      }
    }
    recordPurchasedPlan(plan.id);
    setNotice(
      `Activated ${plan.title} preview locally. Link Google Play Console SKU "${plan.sku}" for live store charging.`,
    );
  }

  function handleRewardedUnlock() {
    if (adRunning) return;
    setAdRunning(true);
    setNotice("Simulating 3s Rewarded Ad slot (replace hook with AdMob RewardedAd in Play release)...");
    window.setTimeout(() => {
      grantRewardPass24h();
      setAdRunning(false);
      setNotice("Unlocked 24h Welllapse Pro Pass + 5 bonus AI food scans!");
    }, 3000);
  }

  return (
    <main className="overflow-x-clip pb-28">
      <section className="border-b border-ink/20 bg-ink px-5 pt-10 pb-10 text-paper md:px-10">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="label !text-vermilion">Welllapse Pro · Revenue &amp; Membership</p>
            <Link
              href="/"
              className="border border-white/25 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] text-paper/80 uppercase hover:border-white"
            >
              ← Back to Log
            </Link>
          </div>

          <h1 className="mt-4 text-[clamp(2.2rem,5vw,4rem)] leading-[0.95] font-black tracking-[-0.04em] uppercase">
            Free core tracker.
            <br />
            <span className="text-vermilion">Pro membership &amp; rewarded passes.</span>
          </h1>

          <div className="mt-6 flex flex-wrap items-center gap-4 border border-white/15 bg-white/5 p-4">
            <div>
              <p className="label !text-paper/55">Current Status</p>
              <p className="mt-0.5 text-lg font-black uppercase text-amber-300">
                {access.isPaidSubscriber
                  ? `Active · ${access.tier}`
                  : access.rewardPassActive
                    ? "Active · 24h Reward Pass"
                    : "Free Plan"}
              </p>
            </div>
            {access.isPro && (
              <button
                type="button"
                onClick={() => {
                  resetToFreeTier();
                  setNotice("Reset back to Free plan.");
                }}
                className="ml-auto border border-white/25 px-3 py-1.5 text-[11px] font-bold tracking-[0.12em] uppercase hover:border-white"
              >
                Reset to Free
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-5 py-10 md:px-10">
        {notice && (
          <p className="mb-6 border-l-4 border-teal bg-teal/10 px-4 py-3 text-[14px] font-semibold">
            {notice}
          </p>
        )}

        {/* Subscription Tiers */}
        <div className="grid gap-4 md:grid-cols-3">
          {PRO_PLANS.map((plan) => {
            const active = access.tier === plan.id;
            return (
              <div
                key={plan.id}
                className={`flex flex-col border p-6 ${
                  plan.badge
                    ? "border-2 border-vermilion bg-white"
                    : "border-ink/25 bg-paper"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-black uppercase">{plan.title}</h2>
                  {plan.badge && (
                    <span className="bg-vermilion px-2 py-0.5 font-mono text-[10px] font-bold text-white uppercase">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="num text-4xl">₹{plan.priceInr}</span>
                  <span className="font-mono text-xs text-graphite">
                    ({plan.priceUsd}) · {plan.billing}
                  </span>
                </div>

                <ul className="mt-5 space-y-2 border-t border-ink/10 pt-4 text-[13px]">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex gap-2">
                      <span className="font-bold text-teal">✓</span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-6">
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(plan)}
                    className={`w-full px-5 py-3 text-[12px] font-bold tracking-[0.14em] uppercase ${
                      active
                        ? "bg-teal text-white"
                        : "bg-ink text-paper hover:bg-vermilion"
                    }`}
                  >
                    {active ? "Current Plan ✓" : `Choose ${plan.id}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Free Rewarded Ad Unlock */}
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="border border-ink/25 bg-stock/60 p-6">
            <p className="label !text-vermilion">Rewarded Unlock (Zero-Friction Monetization)</p>
            <h3 className="mt-2 text-2xl font-black uppercase">
              Watch 1 short ad → Unlock 24h Pro
            </h3>
            <p className="mt-2 text-[14px] text-graphite">
              Free users stay happy without paywalls: one rewarded video grants 24 hours of guided temple audio &amp; bonus AI food scans while generating ad revenue.
            </p>
            <button
              type="button"
              onClick={handleRewardedUnlock}
              disabled={adRunning}
              className="mt-5 bg-vermilion px-5 py-3 text-[12px] font-bold tracking-[0.14em] text-white uppercase disabled:opacity-50"
            >
              {adRunning ? "Playing Rewarded Slot…" : "Unlock 24h Pro Pass Free"}
            </button>
          </div>

          <div className="border border-ink/25 bg-white p-6">
            <p className="label">Store &amp; Revenue Checklist</p>
            <h3 className="mt-2 text-2xl font-black uppercase">
              Ready for Play Console &amp; AdMob
            </h3>
            <ul className="mt-3 space-y-2 text-[13px] text-graphite">
              <li>1. Create SKUs <code>welllapse_pro_monthly</code>, <code>welllapse_pro_yearly</code>, <code>welllapse_pro_lifetime</code> in Google Play Console.</li>
              <li>2. Connect AdMob Rewarded Ad Unit ID in release builds for the 24h Pass slot.</li>
              <li>3. Core steps, frame check-ins, plate lifting &amp; temple stay free for high daily retention.</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
