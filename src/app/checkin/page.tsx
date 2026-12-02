"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/client";
import { dayLabel, dayOf, todayKey } from "@/lib/days";
import { STORE_UPDATED_EVENT } from "@/lib/local-store";
import type { Checkin } from "@/db/schema";
import PoseCamera from "@/components/PoseCamera";
import Timelapse from "@/components/Timelapse";

export default function CheckinPage() {
  const [frames, setFrames] = useState<Checkin[] | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [form, setForm] = useState({ weightKg: "", waistCm: "", chestCm: "", notes: "" });
  const [err, setErr] = useState<string | null>(null);

  const t = todayKey();

  async function refresh() {
    const res = await api.checkins();
    setFrames(res.items);
  }

  useEffect(() => {
    let alive = true;
    const load = () => {
      api
        .checkins()
        .then((res) => {
          if (alive) setFrames(res.items);
        })
        .catch(() => {
          if (alive) setErr("Could not load check-ins.");
        });
    };
    load();
    window.addEventListener(STORE_UPDATED_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(STORE_UPDATED_EVENT, load);
    };
  }, []);

  async function fileFrame() {
    if (!shot) return;
    setSaving(true);
    setErr(null);
    try {
      await api.addCheckin({ day: t, photo: shot, ...form });
      setSaved(t);
      setShot(null);
      setForm({ weightKg: "", waistCm: "", chestCm: "", notes: "" });
      await refresh();
      setTimeout(() => setSaved(null), 4000);
    } catch {
      setErr("Could not file the frame.");
    } finally {
      setSaving(false);
    }
  }

  const list = frames ?? [];
  const todayFrame = frames?.find((f) => f.day === t);
  const monthFrames = frames?.filter((f) => f.day.startsWith(t.slice(0, 7))) ?? [];

  return (
    <main className="overflow-x-clip pb-28">
      {/* header */}
      <section className="border-b border-ink/20 bg-stock/70">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-6 px-5 pt-10 pb-8 md:px-10">
          <div>
            <p className="label">Section 01 — Frame</p>
            <h1 className="mt-3 text-[clamp(2.2rem,8vw,6rem)] leading-[0.88] font-black tracking-[-0.045em] uppercase">
              Today&apos;s
              <br />
              exposure
            </h1>
          </div>
          <div className="max-w-[46ch]">
            <p className="font-serif text-[clamp(1.05rem,2vw,1.4rem)] leading-snug italic">
              Same light, same distance, same spot on the floor. Mount the phone, match the
              outline, and raise a hand in the Palm Zone for a 5-second countdown.
            </p>
            <p className="label mt-4">
              {dayLabel(t)} · {todayFrame ? "frame filed" : "awaiting frame"} ·{" "}
              {monthFrames.length} this month
            </p>
          </div>
        </div>
      </section>

      {/* studio */}
      <section className="mx-auto grid max-w-[1600px] gap-10 px-5 py-10 md:px-10 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <PoseCamera
            shot={shot}
            onCapture={(dataUrl) => setShot(dataUrl)}
            onClear={() => setShot(null)}
            uploadLabel="Load from roll"
          />
        </div>

        {/* slip */}
        <div className="min-w-0">
          <div className="border border-ink/25 bg-white/40 p-6">
            <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
              <p className="label">Frame slip</p>
              <p className="label">№ {String((frames?.length ?? 0) + 1).padStart(3, "0")}</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <Field label="Mass (kg)" value={form.weightKg} onChange={(v) => setForm({ ...form, weightKg: v })} placeholder="80.4" />
              <Field label="Waist (cm)" value={form.waistCm} onChange={(v) => setForm({ ...form, waistCm: v })} placeholder="86.5" />
              <Field label="Chest (cm)" value={form.chestCm} onChange={(v) => setForm({ ...form, chestCm: v })} placeholder="101" />
              <div className="flex items-end">
                <p className="label leading-relaxed">
                  Measurements optional —<br />the photo alone still reports.
                </p>
              </div>
            </div>

            <label className="mt-5 block">
              <span className="label">Note on the slip</span>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
                placeholder="Fasted, morning light, same spot."
                className="mt-2 w-full resize-none border border-ink/25 bg-paper px-3 py-2.5 text-[15px] outline-none focus:border-vermilion"
              />
            </label>

            <button
              onClick={fileFrame}
              disabled={!shot || saving}
              className="mt-5 w-full bg-ink px-6 py-4 text-[13px] font-bold tracking-[0.16em] text-paper uppercase transition-colors hover:bg-vermilion disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? "Filing…" : shot ? "File frame for today" : "Capture a frame first"}
            </button>

            {saved && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 border-l-2 border-teal bg-teal/10 px-3 py-2 text-[14px] text-teal"
              >
                Frame filed for {dayLabel(saved)} — the report on Today has already been
                updated.
              </motion.p>
            )}
            {err && <p className="mt-4 text-[14px] text-vermilion">{err}</p>}

            {todayFrame && (
              <div className="mt-6 border-t border-ink/15 pt-4">
                <p className="label">Already filed today</p>
                <div className="mt-3 flex gap-3">
                  <img src={todayFrame.photo} alt="Filed frame" className="h-28 w-[84px] shrink-0 object-cover" />
                  <div className="text-[14px] leading-relaxed text-graphite">
                    <p className="font-mono text-[13px] text-ink">{todayFrame.day}</p>
                    <p>
                      {todayFrame.weightKg ? `${Number(todayFrame.weightKg).toFixed(1)} kg · ` : ""}
                      {todayFrame.waistCm ? `${Number(todayFrame.waistCm).toFixed(1)} cm` : "no measurements"}
                    </p>
                    <p className="mt-1 italic">{todayFrame.notes ?? "no note"}</p>
                    <p className="label mt-2">Filing again replaces this frame</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* contact sheet */}
      <section className="border-t border-ink/20 bg-stock/60 py-12">
        <div className="mx-auto max-w-[1600px] px-6 md:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
            <div>
              <p className="label">Section 02 — Contact sheet</p>
              <h2 className="mt-2 text-[clamp(1.8rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
                {frames === null ? "Loading roll…" : `${frames.length} frames on file`}
              </h2>
            </div>
            <p className="label max-w-[34ch] text-right">
              Numbered from the oldest exposure · click nothing, it&apos;s a print
            </p>
          </div>

          <div className="mt-6 overflow-x-auto pb-2">
            <div className="film-edge h-7 min-w-max" />
            <div className="grid min-w-max grid-cols-6 gap-px bg-ink/25">
              {list.map((f, i) => (
                <figure key={f.id} className="relative w-[168px] bg-ink">
                  <img src={f.photo} alt={`Frame ${f.day}`} className="h-[224px] w-full object-cover" />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/70 to-transparent px-2 pt-7 pb-2">
                    <div className="flex items-baseline justify-between">
                      <span className="label !text-paper/85">{dayLabel(f.day)}</span>
                      <span className="label !text-vermilion">
                        {String(list.length - i).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="num text-[16px] text-paper">
                        {f.weightKg ? Number(f.weightKg).toFixed(1) : "—"}
                      </span>
                      <span className="label !text-paper/60">
                        {f.waistCm ? `${Number(f.waistCm).toFixed(0)} cm` : ""}
                      </span>
                    </div>
                  </figcaption>
                  {dayOf(f.createdAt) === t && (
                    <span className="absolute top-2 left-2 bg-vermilion px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-white uppercase">
                      Today
                    </span>
                  )}
                </figure>
              ))}
              {!frames &&
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[224px] w-[168px] bg-ink/70 animate-pulse" />
                ))}
            </div>
            <div className="film-edge h-7 min-w-max rotate-180" />
          </div>
        </div>
      </section>

      {/* timelapse */}
      <section className="mx-auto max-w-[1600px] px-6 py-14 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
          <div>
            <p className="label">Section 03 — End of month</p>
            <h2 className="mt-2 text-[clamp(1.8rem,4vw,3rem)] font-black tracking-[-0.04em] uppercase">
              Timelapse
            </h2>
          </div>
          <p className="label max-w-[36ch] text-right">
            Frames played at 0.95 s each · 720 × 1092 · downloadable webm
          </p>
        </div>
        <div className="mt-8">
          {frames && <Timelapse frames={frames.map((f) => ({ day: f.day, photo: f.photo, weightKg: f.weightKg }))} />}
        </div>
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 w-full border border-ink/25 bg-paper px-3 py-2.5 font-mono text-[17px] outline-none focus:border-vermilion"
      />
    </label>
  );
}
