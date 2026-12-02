"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/client";
import { dayLabel, fullDay, todayKey, shiftDay, dayOf } from "@/lib/days";
import { isNativeApp } from "@/lib/native";
import { STORE_UPDATED_EVENT } from "@/lib/local-store";
import { getEffectiveStepTarget, openProfileEditor, useUserProfile } from "@/lib/profile";
import type { Activity, Checkin, Meal } from "@/db/schema";
import CompareSlider, { imageDiffPct } from "@/components/CompareSlider";

const APK_DOWNLOAD_URL = "/Welllapse.apk";

const emptySubscribe = () => () => {};

type Ledger = {
  checkins: Checkin[];
  meals: Meal[];
  activities: Activity[];
};

export default function TodayPage() {
  const [data, setData] = useState<Ledger | null>(null);
  const [diff, setDiff] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { profile } = useUserProfile();
  const stepTarget = getEffectiveStepTarget(profile);
  const showApkDownload = useSyncExternalStore(
    emptySubscribe,
    () => !isNativeApp(),
    () => false,
  );

  const t = todayKey();
  const y = shiftDay(t, -1);

  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([api.checkins(), api.meals(), api.activities()])
        .then(([c, m, a]) => {
          if (!alive) return;
          setData({ checkins: c.items, meals: m.items, activities: a.items });
        })
        .catch(() => alive && setErr("Could not reach local storage."));
    };
    load();
    window.addEventListener(STORE_UPDATED_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(STORE_UPDATED_EVENT, load);
    };
  }, []);

  const today = data?.checkins.find((c) => c.day === t) ?? null;
  const yesterday = data?.checkins.find((c) => c.day === y) ?? null;

  useEffect(() => {
    if (today && yesterday) {
      imageDiffPct(yesterday.photo, today.photo).then((d) => setDiff(d));
    } else {
      setDiff(null);
    }
  }, [today, yesterday]);

  const ledger = useMemo(() => {
    if (!data) return null;
    const inK = data.meals.filter((m) => dayOf(m.eatenAt) === t);
    const outK = data.activities.filter((a) => dayOf(a.doneAt) === t);
    const steps = outK.reduce((s, a) => s + a.steps, 0);
    const eaten = inK.reduce((s, m) => s + m.kcal, 0);
    const burnt = outK.reduce((s, a) => s + a.kcal, 0);
    const streak = (() => {
      let n = 0;
      let cursor = t;
      while (data.checkins.some((c) => c.day === cursor)) {
        n += 1;
        cursor = shiftDay(cursor, -1);
      }
      return n;
    })();
    return { inK, outK, steps, eaten, burnt, streak };
  }, [data, t]);

  const weightDelta =
    today && yesterday && today.weightKg && yesterday.weightKg
      ? Number(today.weightKg) - Number(yesterday.weightKg)
      : null;
  const waistDelta =
    today && yesterday && today.waistCm && yesterday.waistCm
      ? Number(today.waistCm) - Number(yesterday.waistCm)
      : null;

  const verdict = useMemo(() => {
    if (!today) {
      return {
        head: "No frame filed today.",
        body: "The sheet only works if the shutter gets pressed. Shoot today's frame under the same light, in the same spot, and tomorrow this page will have something real to say.",
      };
    }
    if (!yesterday) {
      return {
        head: "First frame of the roll.",
        body: "Nothing to compare against yet — file a second frame tomorrow and the report starts writing itself: pixel delta, mass, girth, and how the two days actually differ.",
      };
    }
    const parts: string[] = [];
    if (weightDelta != null) {
      parts.push(
        weightDelta < -0.05
          ? `mass down ${Math.abs(weightDelta).toFixed(1)} kg`
          : weightDelta > 0.05
            ? `mass up ${weightDelta.toFixed(1)} kg`
            : "mass holding steady",
      );
    }
    if (waistDelta != null) {
      parts.push(
        waistDelta < -0.05
          ? `waist trimming ${Math.abs(waistDelta).toFixed(1)} cm`
          : waistDelta > 0.05
            ? `waist ${waistDelta.toFixed(1)} cm looser`
            : "waist unchanged",
      );
    }
    const head =
      weightDelta != null && weightDelta < -0.05
        ? "The sheet agrees with the scale."
        : weightDelta != null && weightDelta > 0.05
          ? "One day of noise, not a trend."
          : "Holding the line.";
    const diffLine =
      diff == null
        ? ""
        : diff > 6
          ? ` Silhouette shifted ${diff}% frame-to-frame — visible to the eye.`
          : diff > 2
            ? ` Frame delta ${diff}% — subtle, the kind of change a scale misses.`
            : ` Frame delta ${diff}% — essentially the same body in the same light.`;
    return {
      head,
      body: `Compared with ${dayLabel(y)}: ${parts.join(", ") || "no measurements recorded"}.${
        ledger && ledger.eaten > 0 && ledger.burnt > 0
          ? ` Energy ledger reads ${ledger.eaten} kcal in against ${ledger.burnt} kcal out.`
          : ""
      }${diffLine}`,
    };
  }, [today, yesterday, weightDelta, waistDelta, diff, ledger, y]);

  if (err) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-24">
        <p className="label">Fault</p>
        <p className="mt-3 font-serif text-3xl">{err}</p>
      </main>
    );
  }

  const frames = data?.checkins ?? [];

  return (
    <main className="overflow-x-clip pb-28">
      {/* ---------------- hero ---------------- */}
      <header className="relative grain min-h-[82vh] overflow-hidden border-b border-ink/20 bg-ink">
        <img
          src="/images/hero-sheet.jpg"
          alt="A photographic contact sheet on a lightbox"
          className="absolute inset-0 h-full w-full object-cover opacity-90"
          style={{ objectPosition: "35% 50%" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/92 via-ink/60 to-ink/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-ink/40" />

        <div className="relative mx-auto flex min-h-[82vh] max-w-[1600px] flex-col justify-between px-5 pt-7 pb-14 md:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="label !text-paper/70">
              {profile?.name ? `Welllapse · ${profile.name}` : "Welllapse · Daily body log"}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openProfileEditor}
                className="rounded-full border border-paper/50 bg-paper/15 px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-paper transition-colors active:scale-95 hover:bg-paper hover:text-ink"
              >
                {profile
                  ? `${profile.weightKg}kg · ${profile.heightCm}cm · Edit`
                  : "Set Body Profile"}
              </button>
              <span className="label !text-paper/65 text-right">
                {fullDay(t)}
              </span>
            </div>
          </div>

          <div className="my-6 max-w-full">
            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 90, damping: 16 }}
              className="text-[clamp(2.3rem,9vw,8rem)] leading-[0.88] font-black tracking-[-0.045em] text-paper uppercase"
            >
              Shoot it.
              <br />
              File it.
              <br />
              <span className="text-vermilion">Compare it.</span>
            </motion.h1>
            <p className="mt-5 max-w-[34ch] font-serif text-[clamp(1.1rem,2.2vw,1.6rem)] leading-snug text-paper/85 italic">
              One frame a day, developed against yesterday — and at the end of the
              month, the whole roll plays back as a timelapse.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/checkin"
                className="rounded-md bg-vermilion px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] text-white uppercase shadow-md transition-transform active:scale-95 hover:-translate-y-0.5"
              >
                Shoot today&apos;s frame
              </Link>
              <Link
                href="/scan"
                className="rounded-md bg-paper px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] text-ink uppercase shadow-md transition-transform active:scale-95 hover:bg-stock"
              >
                Scan a meal
              </Link>
              {showApkDownload && (
                <a
                  href={APK_DOWNLOAD_URL}
                  download="Welllapse.apk"
                  className="rounded-md bg-teal px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] text-paper uppercase shadow-md transition-transform active:scale-95 hover:opacity-90"
                >
                  Download APK
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-px border border-paper/25 bg-paper/25 md:grid-cols-4">
            <HeroStat label="Frames on sheet" value={data ? String(data.checkins.length) : "—"} unit="shots" />
            <HeroStat label="Streak" value={ledger ? String(ledger.streak) : "—"} unit="days" />
            <HeroStat label="Energy in" value={ledger ? ledger.eaten.toLocaleString() : "—"} unit="kcal" />
            <HeroStat
              label="Steps today"
              value={ledger ? ledger.steps.toLocaleString() : "—"}
              unit={`/ ${stepTarget.toLocaleString()}`}
            />
          </div>
        </div>
      </header>

      {/* ---------------- daily report ---------------- */}
      <section className="mx-auto max-w-[1600px] px-6 pt-14 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
          <div>
            <p className="label">Section 02 — Daily report</p>
            <h2 className="mt-2 text-[clamp(2rem,5vw,3.6rem)] leading-none font-black tracking-[-0.04em] uppercase">
              {dayLabel(t)} vs {dayLabel(y)}
            </h2>
          </div>
          <p className="label max-w-[30ch] text-right">
            Pixel delta measured on a 64×64 sample · mass &amp; girth from the frame slip
          </p>
        </div>

        {!data ? (
          <div className="grid gap-8 py-10 md:grid-cols-2">
            <div className="checker aspect-[3/4] max-w-[440px] animate-pulse" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 bg-stock animate-pulse" />
              <div className="h-24 w-full bg-stock animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="grid gap-10 py-10 lg:grid-cols-[minmax(0,440px)_1fr]">
            <div>
              {today && yesterday ? (
                <>
                  <div className="film-edge h-6" />
                  <CompareSlider
                    beforeSrc={yesterday.photo}
                    afterSrc={today.photo}
                    beforeLabel={dayLabel(y)}
                    afterLabel={dayLabel(today.day)}
                  />
                  <div className="film-edge h-6 rotate-180" />
                </>
              ) : (
                <div className="checker flex aspect-[3/4] max-w-[440px] flex-col items-center justify-center border border-ink/20 px-8 text-center">
                  <p className="label">Awaiting exposure</p>
                  <p className="mt-3 font-serif text-2xl leading-tight italic">
                    {today ? "Yesterday's frame is missing." : "Today's frame is missing."}
                  </p>
                  <Link
                    href="/checkin"
                    className="mt-5 bg-ink px-5 py-3 text-[12px] font-bold tracking-[0.14em] text-paper uppercase"
                  >
                    Open the camera
                  </Link>
                </div>
              )}
              <p className="label mt-3">
                Frame {today ? today.day : "—"} · {today?.notes ?? "no note on the slip"}
              </p>
            </div>

            <div className="min-w-0">
              <p className="label">Verdict</p>
              <h3 className="mt-2 font-serif text-[clamp(1.8rem,3.6vw,2.9rem)] leading-[1.05]">
                {verdict.head}
              </h3>
              <p className="mt-4 max-w-[62ch] text-[15px] leading-relaxed text-graphite">
                {verdict.body}
              </p>

              <div className="mt-8 grid grid-cols-2 gap-px bg-ink/15 md:grid-cols-4">
                <Metric
                  label="Mass"
                  value={today?.weightKg ? Number(today.weightKg).toFixed(1) : "—"}
                  unit="kg"
                  delta={weightDelta}
                  suffix="vs yesterday"
                />
                <Metric
                  label="Waist"
                  value={today?.waistCm ? Number(today.waistCm).toFixed(1) : "—"}
                  unit="cm"
                  delta={waistDelta}
                  suffix="vs yesterday"
                />
                <Metric
                  label="Frame delta"
                  value={diff != null ? diff.toFixed(1) : "—"}
                  unit="%"
                  suffix="pixel difference"
                />
                <Metric
                  label="Energy"
                  value={ledger ? `${ledger.eaten - ledger.burnt > 0 ? "+" : ""}${ledger.eaten - ledger.burnt}` : "—"}
                  unit="kcal"
                  suffix="in minus out"
                />
              </div>

              <div className="mt-10 grid gap-10 md:grid-cols-2">
                <LedgerTable title="Eaten today" rows={ledger?.inK.map((m) => ({
                  a: new Date(m.eatenAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
                  b: m.name,
                  c: `${m.kcal}`,
                })) ?? []} empty="Nothing logged yet — scan your first plate." total={ledger?.eaten ?? 0} />
                <LedgerTable title="Burned today" rows={ledger?.outK.map((a) => ({
                  a: new Date(a.doneAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
                  b: a.name,
                  c: `${a.kcal}`,
                })) ?? []} empty="No movement logged yet — take a walk." total={ledger?.burnt ?? 0} />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ---------------- the sheet ---------------- */}
      <section className="mt-6 border-t border-ink/20 bg-stock/60 py-12">
        <div className="mx-auto max-w-[1600px] px-6 md:px-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="label">Section 03 — The sheet</p>
              <h2 className="mt-2 text-[clamp(1.6rem,3.5vw,2.6rem)] font-black tracking-[-0.03em] uppercase">
                Roll of the month
              </h2>
            </div>
            <Link href="/checkin" className="label !text-vermilion hover:underline">
              Open full sheet →
            </Link>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto pb-2">
          <div className="film-edge h-7 min-w-max" />
          <div className="flex min-w-max gap-px bg-ink/20">
            {frames.slice(0, 31).map((c, i) => (
              <Link
                key={c.id}
                href="/checkin"
                className="group relative block w-[170px] shrink-0 bg-ink transition-transform hover:z-10 hover:-translate-y-1"
              >
                <img
                  src={c.photo}
                  alt={`Frame ${c.day}`}
                  className="h-[226px] w-full object-cover opacity-95 transition-opacity group-hover:opacity-100"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink to-transparent px-2 pt-6 pb-2">
                  <span className="label !text-paper/80">{dayLabel(c.day)}</span>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="num text-[17px] text-paper">
                      {c.weightKg ? Number(c.weightKg).toFixed(1) : "—"}
                    </span>
                    <span className="label !text-paper/60">kg</span>
                  </div>
                </div>
                <span className="label absolute top-2 left-2 !text-vermilion">
                  {String(frames.length - i).padStart(2, "0")}
                </span>
              </Link>
            ))}
            {!data && (
              <div className="h-[226px] w-[170px] bg-ink/80" />
            )}
            {data && frames.length === 0 && (
              <Link
                href="/checkin"
                className="flex h-[226px] w-[220px] flex-col items-center justify-center bg-ink px-5 text-center transition-colors hover:bg-ink/90"
              >
                <span className="label !text-vermilion">Frame 01</span>
                <span className="mt-2 font-serif text-xl italic text-paper/85">
                  No shots yet — shoot today&apos;s frame
                </span>
              </Link>
            )}
          </div>
          <div className="film-edge h-7 min-w-max rotate-180" />
        </div>
      </section>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink/20 pt-5 pb-4">
        <span className="label">Welllapse · Local On-Device Sheet</span>
        <div className="flex items-center gap-5">
          <Link href="/privacy" className="label hover:text-vermilion">
            Privacy Policy
          </Link>
          <Link href="/delete-account" className="label hover:text-vermilion">
            Delete Data
          </Link>
        </div>
      </footer>
    </main>
  );
}

function HeroStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-ink/85 px-4 py-3 backdrop-blur-[2px]">
      <p className="label !text-paper/60">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="num text-[clamp(1.5rem,3vw,2.1rem)] text-paper">{value}</span>
        <span className="label !text-paper/60">{unit}</span>
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
  unit,
  delta,
  suffix,
}: {
  label: string;
  value: string;
  unit: string;
  delta?: number | null;
  suffix: string;
}) {
  const good = delta != null && delta < 0;
  const bad = delta != null && delta > 0;
  return (
    <div className="bg-paper px-4 py-5">
      <p className="label">{label}</p>
      <p className="mt-2 flex items-baseline gap-1">
        <span
          className="num text-[clamp(2rem,4vw,2.8rem)] leading-none"
          style={{
            color: delta != null ? (good ? "#2c6f63" : bad ? "#e03c1f" : undefined) : undefined,
          }}
        >
          {value}
        </span>
        <span className="label">{unit}</span>
      </p>
      <p className="label mt-2">
        {delta != null
          ? `${delta > 0 ? "+" : ""}${delta.toFixed(1)} ${unit} · ${suffix}`
          : suffix}
      </p>
    </div>
  );
}

function LedgerTable({
  title,
  rows,
  empty,
  total,
}: {
  title: string;
  rows: { a: string; b: string; c: string }[];
  empty: string;
  total: number;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between border-b border-ink pb-2">
        <p className="label">{title}</p>
        <p className="num text-[20px]">{total.toLocaleString()}<span className="label ml-1">kcal</span></p>
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 font-serif text-lg text-graphite italic">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-ink/10">
          {rows.map((r, i) => (
            <li key={i} className="flex items-baseline gap-3 py-2.5">
              <span className="label w-12 shrink-0">{r.a}</span>
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{r.b}</span>
              <span className="num text-[15px]">{r.c}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
