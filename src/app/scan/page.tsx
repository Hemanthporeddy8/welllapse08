"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/client";
import { dayLabel, todayKey } from "@/lib/days";
import type { Food, Meal } from "@/db/schema";

type Stats = {
  r: number;
  g: number;
  b: number;
  sat: number;
  value: number;
  contrast: number;
  green: number;
  warm: number;
  dark: number;
  edge: number;
};

type Candidate = Food & { score: number; confidence: number };

const SAMPLES = [
  { src: "/images/food-1.jpg", label: "Bowl on the counter" },
  { src: "/images/food-2.jpg", label: "Diner basket" },
];

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Extracts colour statistics the server ranks the food table against. */
async function analyse(src: string): Promise<{ stats: Stats; thumb: string } | null> {
  try {
    const img = await loadImg(src);
    const N = 160;
    const c = document.createElement("canvas");
    c.width = N;
    c.height = N;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, N, N);
    const { data } = ctx.getImageData(0, 0, N, N);

    let sr = 0, sg = 0, sb = 0, ssat = 0, sval = 0, n = 0;
    let green = 0, warm = 0, dark = 0;
    const luma = new Float32Array(N * N);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      sr += r; sg += g; sb += b;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const l = (max + min) / 2;
      const d = max - min;
      const sat = l > 0 && d > 0 ? d / (1 - Math.abs(2 * l - 1)) : 0;
      ssat += sat; sval += max;
      luma[p] = 0.299 * r + 0.587 * g + 0.114 * b;
      if (max === g && sat > 0.16 && l > 0.15) green++;
      if (max === r && b < 0.6 && sat > 0.2 && r > 0.35) warm++;
      if (max < 0.3) dark++;
      n++;
    }

    let mean = 0;
    for (let p = 0; p < luma.length; p++) mean += luma[p];
    mean /= luma.length;
    let variance = 0;
    for (let p = 0; p < luma.length; p++) variance += (luma[p] - mean) ** 2;
    variance /= luma.length;

    let edgeSum = 0;
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        const gx = -luma[i - N - 1] - 2 * luma[i - 1] - luma[i + N - 1] + luma[i - N + 1] + 2 * luma[i + 1] + luma[i + N + 1];
        const gy = -luma[i - N - 1] - 2 * luma[i - N] - luma[i - N + 1] + luma[i + N - 1] + 2 * luma[i + N] + luma[i + N + 1];
        edgeSum += Math.hypot(gx, gy);
      }
    }

    return {
      stats: {
        r: Math.round((sr / n) * 255),
        g: Math.round((sg / n) * 255),
        b: Math.round((sb / n) * 255),
        sat: Number((ssat / n).toFixed(3)),
        value: Number((sval / n).toFixed(3)),
        contrast: Number(Math.sqrt(variance).toFixed(3)),
        green: Number((green / n).toFixed(3)),
        warm: Number((warm / n).toFixed(3)),
        dark: Number((dark / n).toFixed(3)),
        edge: Number((edgeSum / (N * N)).toFixed(3)),
      },
      thumb: c.toDataURL("image/jpeg", 0.9),
    };
  } catch {
    return null;
  }
}

/** Posterise + sobel outline: the photo redrawn as a flat cartoon. */
function cartoonize(img: HTMLImageElement): HTMLCanvasElement {
  const S = 132;
  const small = document.createElement("canvas");
  small.width = S;
  small.height = S;
  const sctx = small.getContext("2d")!;
  const sc = Math.min(img.width, img.height);
  sctx.drawImage(img, (img.width - sc) / 2, (img.height - sc) / 2, sc, sc, 0, 0, S, S);
  const src = sctx.getImageData(0, 0, S, S);
  const d = src.data;
  const luma = new Float32Array(S * S);

  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    // push saturation a little, posterise to 5 levels per channel
    const avg = (r + g + b) / 3;
    r = avg + (r - avg) * 1.25;
    g = avg + (g - avg) * 1.25;
    b = avg + (b - avg) * 1.25;
    const L = 5;
    const q = (v: number) => Math.round((Math.max(0, Math.min(255, v)) / 255) * L) * (255 / L);
    d[i] = q(r); d[i + 1] = q(g); d[i + 2] = q(b);
    luma[p] = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
  }

  // ink outlines where the gradient is strong
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      const gx = luma[i + 1] - luma[i - 1];
      const gy = luma[i + S] - luma[i - S];
      const mag = Math.hypot(gx, gy);
      if (mag > 0.26) {
        const j = i * 4;
        d[j] = 23; d[j + 1] = 20; d[j + 2] = 15;
      }
    }
  }
  sctx.putImageData(src, 0, 0);

  const big = document.createElement("canvas");
  big.width = 720;
  big.height = 720;
  const bctx = big.getContext("2d")!;
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(small, 0, 0, 720, 720);
  return big;
}

function fitText(ctx: CanvasRenderingContext2D, text: string, max: number, start: number, weight: string) {
  let size = start;
  do {
    ctx.font = `${weight} ${size}px Archivo, Helvetica, sans-serif`;
    if (ctx.measureText(text).width <= max) break;
    size -= 2;
  } while (size > 14);
  return size;
}

export default function ScanPage() {
  const [source, setSource] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [portion, setPortion] = useState(1);
  const [mealType, setMealType] = useState("lunch");
  const [busy, setBusy] = useState(false);
  const [cartoon, setCartoon] = useState<string | null>(null);
  const [slateUrl, setSlateUrl] = useState<string | null>(null);
  const [saved, setSaved] = useState<Meal | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [hint, setHint] = useState<string | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const t = todayKey();

  useEffect(() => {
    api.meals().then((r) => setMeals(r.items.slice(0, 8))).catch(() => {});
  }, [saved]);

  useEffect(() => () => stream?.getTracks().forEach((s) => s.stop()), [stream]);

  const kcal = picked ? Math.round(picked.kcal * portion) : 0;
  const macros = picked
    ? {
        p: Math.round(picked.protein * portion),
        c: Math.round(picked.carb * portion),
        f: Math.round(picked.fat * portion),
      }
    : null;

  async function runScan(src: string) {
    setBusy(true);
    setErr(null);
    setSaved(null);
    setSlateUrl(null);
    try {
      const a = await analyse(src);
      if (!a) throw new Error("analyse failed");
      setStats(a.stats);
      setSource(a.thumb);
      const res = await api.scan({ stats: a.stats, hint });
      setCandidates(res.candidates);
      setPicked(res.candidates[0] ?? null);
      const img = await loadImg(a.thumb);
      setCartoon(cartoonize(img).toDataURL("image/png"));
    } catch {
      setErr("That image couldn't be read — try another shot.");
    } finally {
      setBusy(false);
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => runScan(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function openCamera() {
    setErr(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      setStream(s);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          void videoRef.current.play();
        }
      });
    } catch {
      setErr("Camera blocked — pick a photo from the roll instead.");
    }
  }

  function shoot() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    const url = c.toDataURL("image/jpeg", 0.9);
    stream?.getTracks().forEach((s) => s.stop());
    setStream(null);
    runScan(url);
  }

  /** Composites the cartoon onto a 1080×1350 share slate. */
  async function buildSlate() {
    if (!cartoon || !picked) return;
    const W = 1080, H = 1350;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const art = await loadImg(cartoon);

    ctx.fillStyle = "#f4efe6";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(art, 0, 0, W, 1080);

    // vermilion scan tag
    ctx.fillStyle = "#e03c1f";
    ctx.fillRect(48, 48, 330, 54);
    ctx.fillStyle = "#ffffff";
    ctx.font = "500 24px 'IBM Plex Mono', monospace";
    ctx.fillText(`SCANNED · ${dayLabel(t)}`, 68, 84);

    // confidence chip
    ctx.fillStyle = "rgba(23,20,15,0.86)";
    const conf = `${picked.confidence}% MATCH`;
    ctx.font = "500 22px 'IBM Plex Mono', monospace";
    const cw = ctx.measureText(conf).width + 40;
    ctx.fillRect(W - 48 - cw, 48, cw, 54);
    ctx.fillStyle = "#f4efe6";
    ctx.fillText(conf, W - 28 - cw, 84);

    // ink footer
    ctx.fillStyle = "#17140f";
    ctx.fillRect(0, 1080, W, H - 1080);
    ctx.fillStyle = "#e03c1f";
    ctx.fillRect(0, 1080, W, 8);

    ctx.fillStyle = "#f4efe6";
    const name = portion === 1 ? picked.name : `${picked.name} ×${portion}`;
    fitText(ctx, name, W - 96, 60, "800");
    ctx.fillText(name, 48, 1170);

    ctx.fillStyle = "#e03c1f";
    ctx.font = "900 118px Archivo, Helvetica, sans-serif";
    ctx.fillText(String(kcal), 48, 1300);
    const kw = ctx.measureText(String(kcal)).width;
    ctx.fillStyle = "#8d8579";
    ctx.font = "500 26px 'IBM Plex Mono', monospace";
    ctx.fillText("KCAL", 48 + kw + 18, 1300);

    if (macros) {
      const line = `P ${macros.p}g   C ${macros.c}g   F ${macros.f}g   ·   ${picked.serving} serving`;
      ctx.fillStyle = "#c8c0b4";
      ctx.font = "500 26px 'IBM Plex Mono', monospace";
      const lw = ctx.measureText(line).width;
      ctx.fillText(line, W - 48 - lw, 1300);
    }

    // wordmark
    ctx.fillStyle = "#8d8579";
    ctx.font = "500 22px 'IBM Plex Mono', monospace";
    ctx.fillText("PROOF SHEET · DAILY CALORIE SCAN", 48, 1128);

    setSlateUrl(c.toDataURL("image/png"));
  }

  useEffect(() => {
    if (cartoon && picked) void buildSlate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartoon, picked, portion]);

  async function logMeal() {
    if (!picked) return;
    try {
      const res = await api.addMeal({
        name: portion === 1 ? picked.name : `${picked.name} ×${portion}`,
        kcal,
        protein: macros?.p ?? 0,
        carb: macros?.c ?? 0,
        fat: macros?.f ?? 0,
        confidence: picked.confidence,
        mealType,
        photo: cartoon,
      });
      setSaved(res.item);
      const list = await api.meals();
      setMeals(list.items.slice(0, 8));
    } catch {
      setErr("Could not save the meal.");
    }
  }

  const shareText = useMemo(
    () =>
      picked
        ? `${kcal} kcal · ${picked.name} — scanned on the Proof Sheet. P ${macros?.p}g C ${macros?.c}g F ${macros?.f}g.`
        : "",
    [picked, kcal, macros],
  );

  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    typeof window !== "undefined" ? window.location.origin : "",
  )}`;

  return (
    <main className="pb-28">
      <section className="border-b border-ink/20 bg-stock/70">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-6 px-6 pt-10 pb-8 md:px-10">
          <div>
            <p className="label">Section 03 — Scan</p>
            <h1 className="mt-3 text-[clamp(2.6rem,8vw,6rem)] leading-[0.88] font-black tracking-[-0.045em] uppercase">
              Point at
              <br />
              <span className="text-vermilion">the plate</span>
            </h1>
          </div>
          <p className="max-w-[46ch] font-serif text-[clamp(1.05rem,2vw,1.4rem)] leading-snug italic">
            The frame gets read for colour, texture and edge, matched against a table of
            fifty foods, then redrawn as a cartoon you can post.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1600px] px-6 py-12 md:px-10">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr]">
          {/* ---- capture ---- */}
          <div>
            <div className="relative grain aspect-[4/3] w-full overflow-hidden bg-ink">
              {stream ? (
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              ) : source ? (
                <img src={source} alt="Scanned plate" className="h-full w-full object-cover" />
              ) : (
                <div className="checker flex h-full w-full flex-col items-center justify-center gap-3 px-8 text-center">
                  <span className="label !text-paper/70">No plate in frame</span>
                  <p className="max-w-[30ch] font-serif text-2xl text-paper/90 italic">
                    Shoot it straight down, fill the frame, keep the table out of it.
                  </p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-5 border border-paper/25" />
              {busy && (
                <div className="absolute inset-0 flex items-center justify-center bg-ink/70">
                  <span className="label !text-paper animate-pulse">Reading colours…</span>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {!stream && (
                <button
                  onClick={openCamera}
                  className="bg-vermilion px-5 py-3 text-[13px] font-bold tracking-[0.14em] text-white uppercase"
                >
                  Open camera
                </button>
              )}
              {stream && (
                <button
                  onClick={shoot}
                  className="border-2 border-vermilion bg-paper px-5 py-3 text-[13px] font-bold tracking-[0.14em] uppercase"
                >
                  Capture &amp; scan
                </button>
              )}
              <label className="label cursor-pointer border border-ink/30 px-4 py-3 hover:bg-ink hover:!text-paper">
                From roll
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
              </label>
              {SAMPLES.map((s) => (
                <button
                  key={s.src}
                  onClick={() => runScan(s.src)}
                  className="label border border-ink/30 px-4 py-3 hover:bg-ink hover:!text-paper"
                >
                  Try: {s.label}
                </button>
              ))}
            </div>

            {err && <p className="mt-3 text-[14px] text-vermilion">{err}</p>}

            {stats && (
              <div className="mt-6 grid grid-cols-2 gap-px bg-ink/15 sm:grid-cols-5">
                {[
                  ["Hue R", String(stats.r)],
                  ["Hue G", String(stats.g)],
                  ["Hue B", String(stats.b)],
                  ["Sat", stats.sat.toFixed(2)],
                  ["Edge", stats.edge.toFixed(2)],
                ].map(([k, v]) => (
                  <div key={k} className="bg-paper px-3 py-3">
                    <p className="label">{k}</p>
                    <p className="num mt-1 text-[20px]">{v}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ---- verdict ---- */}
          <div className="min-w-0">
            {!picked ? (
              <div className="flex h-full min-h-[380px] flex-col justify-center border border-dashed border-ink/30 px-8 py-12 text-center">
                <p className="label">Awaiting analysis</p>
                <p className="mt-4 font-serif text-[clamp(1.4rem,3vw,2rem)] leading-tight italic">
                  Capture a plate and the matcher will name it, cost it in calories and
                  hand you a cartoon.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
                  <p className="label">Best match</p>
                  <p className="label">{picked.confidence}% confidence</p>
                </div>

                <div className="mt-5 flex flex-wrap items-end gap-6">
                  <div>
                    <p className="text-[clamp(1.6rem,3.4vw,2.4rem)] leading-none font-black tracking-[-0.03em] uppercase">
                      {picked.name}
                    </p>
                    <p className="label mt-2">
                      {picked.category} · {picked.serving} · {picked.texture}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="num text-[clamp(3rem,8vw,5rem)] leading-[0.85] text-vermilion">
                      {kcal}
                    </p>
                    <p className="label mt-1">kcal · {portion}×</p>
                  </div>
                </div>

                <div className="mt-4 h-2 w-full bg-ink/12">
                  <motion.div
                    className="h-full bg-teal"
                    initial={{ width: 0 }}
                    animate={{ width: `${picked.confidence}%` }}
                    transition={{ type: "spring", stiffness: 80, damping: 18 }}
                  />
                </div>

                <div className="mt-6 grid grid-cols-3 gap-px bg-ink/15">
                  {[
                    ["Protein", macros?.p ?? 0],
                    ["Carbs", macros?.c ?? 0],
                    ["Fat", macros?.f ?? 0],
                  ].map(([k, v]) => (
                    <div key={k as string} className="bg-paper px-4 py-4">
                      <p className="label">{k as string}</p>
                      <p className="num mt-1 text-[26px]">
                        {v as number}
                        <span className="label ml-1">g</span>
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <span className="label mr-1">Portion</span>
                  {[0.5, 1, 1.5, 2].map((p) => (
                    <button
                      key={p}
                      onClick={() => setPortion(p)}
                      className={`px-3.5 py-2 font-mono text-[13px] transition-colors ${
                        portion === p ? "bg-ink text-paper" : "border border-ink/30 hover:bg-ink/10"
                      }`}
                    >
                      {p}×
                    </button>
                  ))}
                  <span className="label ml-3 mr-1">Meal</span>
                  {["breakfast", "lunch", "dinner", "snack"].map((m) => (
                    <button
                      key={m}
                      onClick={() => setMealType(m)}
                      className={`px-3.5 py-2 font-mono text-[12px] uppercase transition-colors ${
                        mealType === m ? "bg-vermilion text-white" : "border border-ink/30 hover:bg-ink/10"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {candidates.length > 1 && (
                  <div className="mt-6">
                    <p className="label">Other readings</p>
                    <ul className="mt-2 divide-y divide-ink/10">
                      {candidates.slice(1).map((c) => (
                        <li key={c.id}>
                          <button
                            onClick={() => setPicked(c)}
                            className="flex w-full items-baseline gap-3 py-2.5 text-left hover:bg-ink/5"
                          >
                            <span className="flex-1 text-[14px] font-medium">{c.name}</span>
                            <span className="label">{c.confidence}%</span>
                            <span className="num w-16 text-right text-[15px]">{c.kcal}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    onClick={logMeal}
                    className="bg-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] text-paper uppercase hover:bg-vermilion"
                  >
                    {saved ? "Logged ✓" : "Log to journal"}
                  </button>
                  <a
                    href={xUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase hover:bg-ink hover:text-paper"
                  >
                    Share on X
                  </a>
                  <a
                    href={fbUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="border border-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase hover:bg-ink hover:text-paper"
                  >
                    Facebook
                  </a>
                  {slateUrl && (
                    <a
                      href={slateUrl}
                      download={`scan-${picked.name.toLowerCase().replace(/\s+/g, "-")}.png`}
                      className="border border-vermilion px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] text-vermilion uppercase hover:bg-vermilion hover:text-white"
                    >
                      Download slate
                    </a>
                  )}
                </div>
                {saved && (
                  <p className="mt-4 border-l-2 border-teal bg-teal/10 px-3 py-2 text-[14px] text-teal">
                    {saved.name} filed at {saved.kcal} kcal — Today&apos;s energy-in
                    counter moved.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* ---- cartoon slate + journal ---- */}
      {(cartoon || meals.length > 0) && (
        <section className="border-t border-ink/20 bg-stock/60 py-12">
          <div className="mx-auto grid max-w-[1600px] gap-10 px-6 md:px-10 lg:grid-cols-[minmax(0,460px)_1fr]">
            <div>
              <p className="label">Share slate · 1080 × 1350</p>
              <div className="mt-3 border border-ink/25 bg-white/50 p-3">
                {slateUrl ? (
                  <img src={slateUrl} alt="Cartoon share slate" className="w-full" />
                ) : (
                  <div className="checker flex aspect-[4/5] items-center justify-center">
                    <span className="label">Rendering cartoon…</span>
                  </div>
                )}
              </div>
              <p className="label mt-3">
                Cartoonised with 5-level posterisation + sobel ink outlines
              </p>
            </div>

            <div>
              <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
                <p className="label">Journal — recent scans</p>
                <p className="label">{meals.length} entries</p>
              </div>
              <ul className="mt-2 divide-y divide-ink/10">
                {meals.map((m) => (
                  <li key={m.id} className="flex items-center gap-4 py-3">
                    {m.photo ? (
                      <img src={m.photo} alt="" className="h-14 w-14 shrink-0 object-cover" />
                    ) : (
                      <span className="checker h-14 w-14 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{m.name}</p>
                      <p className="label mt-1">
                        {m.mealType} · {new Date(m.eatenAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                        {m.confidence}% match
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="num text-[20px]">{m.kcal}</p>
                      <p className="label">kcal</p>
                    </div>
                  </li>
                ))}
                {meals.length === 0 && (
                  <li className="py-6 font-serif text-lg text-graphite italic">
                    Nothing scanned yet today.
                  </li>
                )}
              </ul>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
