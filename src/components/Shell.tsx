"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { dayOf, todayKey } from "@/lib/days";
import { STORE_UPDATED_EVENT } from "@/lib/local-store";
import { PROFILE_UPDATED_EVENT, useUserProfile } from "@/lib/profile";

export const SANCTUARY_FULLSCREEN_EVENT = "welllapse:sanctuary-fullscreen";

function subscribeSanctuary(cb: () => void) {
  window.addEventListener(SANCTUARY_FULLSCREEN_EVENT, cb);
  return () => window.removeEventListener(SANCTUARY_FULLSCREEN_EVENT, cb);
}

function getSanctuarySnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.sanctuaryFullscreen === "1";
}

function getSanctuaryServerSnapshot(): boolean {
  return false;
}

const ROUTES = [
  { key: "01", href: "/", label: "Today" },
  { key: "02", href: "/checkin", label: "Frame" },
  { key: "03", href: "/scan", label: "Scan" },
  { key: "04", href: "/train", label: "Walk" },
  { key: "05", href: "/workout", label: "Workout" },
  { key: "06", href: "/meditate", label: "Temple" },
];

export default function Shell() {
  const pathname = usePathname();
  const isSanctuaryFullscreen = useSyncExternalStore(
    subscribeSanctuary,
    getSanctuarySnapshot,
    getSanctuaryServerSnapshot,
  );
  const { profile } = useUserProfile();
  const [readout, setReadout] = useState<{ inK: number; outK: number; weight: number | null } | null>(
    null,
  );

  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([api.meals(), api.activities(), api.checkins()])
        .then(([m, a, c]) => {
          if (!alive) return;
          const t = todayKey();
          const inK = m.items.filter((x) => dayOf(x.eatenAt) === t).reduce((s, x) => s + x.kcal, 0);
          const outK = a.items.filter((x) => dayOf(x.doneAt) === t).reduce((s, x) => s + x.kcal, 0);
          const weight = c.items[0]?.weightKg
            ? Number(c.items[0].weightKg)
            : (profile?.weightKg ?? null);
          setReadout({ inK, outK, weight });
        })
        .catch(() => {});
    };

    load();
    window.addEventListener(STORE_UPDATED_EVENT, load);
    window.addEventListener(PROFILE_UPDATED_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(STORE_UPDATED_EVENT, load);
      window.removeEventListener(PROFILE_UPDATED_EVENT, load);
    };
  }, [pathname, profile]);

  const net = readout ? readout.inK - readout.outK : null;

  if (isSanctuaryFullscreen && pathname.startsWith("/meditate")) {
    return null;
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-ink/25 bg-stock/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[68px] max-w-[1600px] items-stretch gap-0 px-3 md:px-6">
        <div className="hidden shrink-0 flex-col justify-center pr-5 md:flex">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-black uppercase leading-none tracking-[-0.03em]">
              Proof&nbsp;Sheet
            </span>
            <Link
              href="/pro"
              className="border border-vermilion bg-vermilion/10 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.1em] text-vermilion uppercase hover:bg-vermilion hover:text-white"
            >
              Pro
            </Link>
          </div>
          <span className="label mt-1">Daily body log · № 12</span>
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-6 items-stretch md:flex">
          {ROUTES.map((r) => {
            const active =
              r.href === "/" ? pathname === "/" : pathname.startsWith(r.href);
            return (
              <Link
                key={r.href}
                href={r.href}
                className={`group relative flex min-w-0 flex-col justify-center px-1.5 text-center transition-colors md:shrink-0 md:px-5 md:text-left ${
                  active ? "text-ink" : "text-graphite hover:text-ink"
                }`}
              >
                <span className="label !text-[9px]" style={{ color: active ? "#e03c1f" : undefined }}>
                  {r.key}
                </span>
                <span
                  className={`mt-1 truncate text-[11px] font-semibold uppercase tracking-[0.06em] sm:text-[13px] sm:tracking-[0.1em] ${
                    active ? "" : "opacity-80"
                  }`}
                >
                  {r.label}
                </span>
                <span
                  className={`absolute inset-x-1.5 bottom-0 h-[3px] transition-all md:inset-x-3 ${
                    active ? "bg-vermilion" : "bg-transparent"
                  }`}
                />
              </Link>
            );
          })}
        </div>

        <div className="hidden shrink-0 items-stretch border-l border-ink/20 pl-5 lg:flex">
          <Readout label="In" value={readout ? readout.inK.toLocaleString() : "—"} unit="kcal" />
          <Readout label="Out" value={readout ? readout.outK.toLocaleString() : "—"} unit="kcal" />
          <Readout
            label="Net"
            value={net == null ? "—" : `${net > 0 ? "+" : ""}${net}`}
            unit="kcal"
            accent={net != null && net > 0 ? "#e03c1f" : "#2c6f63"}
          />
          <Readout
            label="Mass"
            value={readout?.weight != null ? readout.weight.toFixed(1) : "—"}
            unit="kg"
          />
        </div>
      </div>
    </nav>
  );
}

function Readout({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: string;
  unit: string;
  accent?: string;
}) {
  return (
    <div className="flex min-w-[86px] flex-col justify-center border-r border-ink/10 px-4 last:border-r-0">
      <span className="label">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-1">
        <span
          className="num text-[20px] leading-none"
          style={{ color: accent ?? undefined }}
        >
          {value}
        </span>
        <span className="label" style={{ letterSpacing: "0.08em" }}>
          {unit}
        </span>
      </span>
    </div>
  );
}
