"use client";

import { useEffect, useRef, useState } from "react";
import { dayLabel } from "@/lib/days";

type Frame = { day: string; photo: string; weightKg: string | null };

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function Timelapse({ frames }: { frames: Frame[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"idle" | "rendering" | "done" | "unsupported">("idle");
  const [progress, setProgress] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const sorted = [...frames].sort((a, b) => a.day.localeCompare(b.day));
  const month = sorted.length ? sorted[sorted.length - 1].day.slice(0, 7) : "";
  const inMonth = sorted.filter((f) => f.day.startsWith(month));

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  function pickMime(): string | null {
    const candidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4",
    ];
    for (const c of candidates) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c)) return c;
    }
    return null;
  }

  async function render() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (inMonth.length < 2) {
      setNote("File at least two frames this month before rendering.");
      return;
    }
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      setStatus("unsupported");
      return;
    }
    const mime = pickMime();
    if (!mime) {
      setStatus("unsupported");
      return;
    }

    setStatus("rendering");
    setProgress(0);
    setNote(null);
    if (url) URL.revokeObjectURL(url);
    setUrl(null);

    const images = await Promise.all(inMonth.map((f) => loadImage(f.photo)));
    const usable = images
      .map((img, i) => ({ img, frame: inMonth[i] }))
      .filter((x) => x.img !== null) as { img: HTMLImageElement; frame: Frame }[];
    if (usable.length < 2) {
      setStatus("idle");
      setNote("Frames could not be decoded for rendering.");
      return;
    }

    const W = canvas.width;
    const H = canvas.height;
    const slate = 132;
    const edge = 30;

    const drawOne = (i: number, alpha: number) => {
      const { img, frame } = usable[i];
      const top = 0;
      const boxH = H - slate;
      // cover-fit
      const scale = Math.max((W - edge * 2) / img.width, boxH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (W - dw) / 2, (boxH - dh) / 2, dw, dh);
      ctx.restore();
      void frame;
    };

    const drawSlate = (i: number, frac: number) => {
      const f = usable[Math.min(usable.length - 1, i)].frame;
      // sprocket edges
      ctx.fillStyle = "#0d0a08";
      ctx.fillRect(0, 0, edge, H - slate);
      ctx.fillRect(W - edge, 0, edge, H - slate);
      ctx.fillStyle = "#f4efe6";
      const hole = (x: number, y: number) => {
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, 10, 16, 3);
        else ctx.rect(x, y, 10, 16);
        ctx.fill();
      };
      for (let y = 18; y < H - slate; y += 44) {
        hole(edge / 2 - 5, y - 8);
        hole(W - edge / 2 - 5, y - 8);
      }
      // bottom slate
      ctx.fillStyle = "#17140f";
      ctx.fillRect(0, H - slate, W, slate);
      ctx.fillStyle = "#e03c1f";
      ctx.fillRect(0, H - slate, W, 5);

      ctx.fillStyle = "#f4efe6";
      ctx.font = "900 54px Archivo, Helvetica, sans-serif";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(dayLabel(f.day), edge + 6, H - slate + 64);

      ctx.fillStyle = "#8d8579";
      ctx.font = "500 20px 'IBM Plex Mono', monospace";
      ctx.fillText(
        `FRAME ${String(i + 1).padStart(2, "0")} / ${String(usable.length).padStart(2, "0")}`,
        edge + 6,
        H - 30,
      );
      if (f.weightKg) {
        ctx.fillStyle = "#f4efe6";
        ctx.font = "900 40px Archivo, Helvetica, sans-serif";
        const txt = `${Number(f.weightKg).toFixed(1)} kg`;
        ctx.fillText(txt, W - edge - 6 - ctx.measureText(txt).width, H - slate + 64);
      }
      // frame counter top-left
      ctx.fillStyle = "rgba(224,60,31,0.95)";
      ctx.fillRect(edge + 10, 14, 54, 30);
      ctx.fillStyle = "#fff";
      ctx.font = "500 18px 'IBM Plex Mono', monospace";
      ctx.fillText(String(i + 1).padStart(2, "0"), edge + 24, 36);

      void frac;
    };

    const blank = () => {
      ctx.fillStyle = "#0d0a08";
      ctx.fillRect(0, 0, W, H);
    };

    blank();
    drawOne(0, 1);
    drawSlate(0, 0);

    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const finished = new Promise<void>((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        setUrl(URL.createObjectURL(blob));
        setStatus("done");
        resolve();
      };
    });

    rec.start(200);
    const msPer = 950;
    const total = usable.length * msPer;
    const t0 = performance.now();

    await new Promise<void>((resolve) => {
      const step = () => {
        const elapsed = performance.now() - t0;
        const idx = Math.min(usable.length - 1, Math.floor(elapsed / msPer));
        const frac = Math.min(1, (elapsed - idx * msPer) / msPer);
        blank();
        drawOne(idx, 1);
        if (idx < usable.length - 1 && frac > 0.65) {
          drawOne(idx + 1, (frac - 0.65) / 0.35);
        }
        drawSlate(idx, frac);
        setProgress(Math.min(1, elapsed / total));
        if (elapsed >= total) resolve();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    await new Promise((r) => setTimeout(r, 350));
    rec.stop();
    await finished;
    stream.getTracks().forEach((t) => t.stop());
    setProgress(1);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div>
        <div className="film-edge h-6" />
        <canvas
          ref={canvasRef}
          width={720}
          height={1092}
          className="block aspect-[720/1092] w-full bg-ink"
          aria-label="Timelapse render canvas"
        />
        <div className="film-edge h-6 rotate-180" />
        <div className="mt-3 h-1.5 w-full bg-ink/15">
          <div
            className="h-full bg-vermilion transition-[width] duration-150"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <p className="label mt-2">
          {status === "rendering"
            ? `Rendering… ${Math.round(progress * 100)}%`
            : status === "done"
              ? "Render complete — file ready"
              : status === "unsupported"
                ? "This browser can't record video"
                : "Idle · 720 × 1092 · webm"}
        </p>
      </div>

      <div className="flex min-w-0 flex-col">
        <p className="label">Playback</p>
        <h3 className="mt-2 font-serif text-[clamp(1.6rem,3vw,2.4rem)] leading-tight">
          The whole month, {inMonth.length} frames long.
        </h3>
        <p className="mt-3 max-w-[58ch] text-[15px] leading-relaxed text-graphite">
          Every filed frame is drawn to a 720 × 1092 canvas with its date slate, then
          recorded through <span className="font-mono text-[13px]">MediaRecorder</span>{" "}
          into a single video file. Post it straight to your feed, or keep it as the
          month&apos;s proof.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={render}
            disabled={status === "rendering"}
            className="bg-vermilion px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] text-white uppercase transition-transform hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {status === "rendering"
              ? "Rendering…"
              : status === "done"
                ? "Render again"
                : "Render timelapse"}
          </button>
          {url && (
            <a
              href={url}
              download={`proof-sheet-${month || "timelapse"}.webm`}
              className="border border-ink px-6 py-3.5 text-[13px] font-bold tracking-[0.14em] uppercase transition-colors hover:bg-ink hover:text-paper"
            >
              Download video
            </a>
          )}
        </div>

        {note && <p className="mt-4 font-serif text-lg italic text-vermilion">{note}</p>}
        {status === "unsupported" && (
          <p className="mt-4 max-w-[52ch] font-serif text-lg italic text-vermilion">
            Your browser won&apos;t record canvas output — try Chrome or Edge, or take the
            frame sequence below as PNGs.
          </p>
        )}

        {url && (
          <div className="mt-6">
            <video src={url} controls loop playsInline className="w-full max-w-[420px] border border-ink/20" />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `My month on the Proof Sheet — ${inMonth.length} frames of daily check-ins.`,
                    );
                    setNote("Caption copied to clipboard.");
                  } catch {
                    setNote("Clipboard blocked — copy the caption manually.");
                  }
                }}
                className="label border border-ink/30 px-3 py-2 hover:bg-ink hover:!text-paper"
              >
                Copy caption
              </button>
              <a
                href="https://twitter.com/intent/tweet?text=My%20month%20on%20the%20Proof%20Sheet%20%E2%80%94%20daily%20body%20frames%20compiled%20into%20a%20timelapse."
                target="_blank"
                rel="noreferrer"
                className="label border border-ink/30 px-3 py-2 hover:bg-ink hover:!text-paper"
              >
                Share on X
              </a>
            </div>
          </div>
        )}

        <div className="mt-8 border-t border-ink/15 pt-4">
          <p className="label">Roll status</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-[14px] sm:grid-cols-3">
            <li className="flex justify-between border-b border-ink/10 pb-1">
              <span className="text-graphite">Month</span>
              <span className="font-mono">{month || "—"}</span>
            </li>
            <li className="flex justify-between border-b border-ink/10 pb-1">
              <span className="text-graphite">Frames</span>
              <span className="font-mono">{inMonth.length}</span>
            </li>
            <li className="flex justify-between border-b border-ink/10 pb-1">
              <span className="text-graphite">Runtime</span>
              <span className="font-mono">
                {inMonth.length ? `${((inMonth.length * 0.95).toFixed(1))}s` : "—"}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
