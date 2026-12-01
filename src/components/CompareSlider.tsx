"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export default function CompareSlider({
  beforeSrc,
  afterSrc,
  beforeLabel,
  afterLabel,
}: {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel: string;
  afterLabel: string;
}) {
  const [pos, setPos] = useState(52);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const move = useCallback((clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const p = ((clientX - r.left) / r.width) * 100;
    setPos(Math.max(2, Math.min(98, p)));
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (dragging.current) move(e.clientX);
    };
    const onUp = () => (dragging.current = false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [move]);

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="slider"
      aria-label="Compare yesterday and today"
      aria-valuenow={Math.round(pos)}
      aria-valuemin={0}
      aria-valuemax={100}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setPos((p) => Math.max(2, p - 4));
        if (e.key === "ArrowRight") setPos((p) => Math.min(98, p + 4));
      }}
      onPointerDown={(e) => {
        dragging.current = true;
        move(e.clientX);
      }}
      className="relative aspect-[3/4] w-full cursor-ew-resize touch-none overflow-hidden bg-ink select-none focus:outline-2 focus:outline-offset-2 focus:outline-vermilion"
    >
      <img
        src={afterSrc}
        alt={`Frame ${afterLabel}`}
        className="absolute inset-0 h-full w-full object-cover"
        draggable={false}
      />
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={`Frame ${beforeLabel}`}
          className="h-full w-full object-cover grayscale-[0.15]"
          draggable={false}
        />
        <div className="absolute inset-0 bg-ink/25 mix-blend-multiply" />
      </div>

      <div
        className="absolute inset-y-0 w-px bg-vermilion"
        style={{ left: `${pos}%` }}
      >
        <span className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-vermilion bg-paper">
          <span className="label !text-ink">◀▶</span>
        </span>
      </div>

      <span className="label absolute top-3 left-3 bg-ink/75 px-2 py-1 !text-paper">
        {beforeLabel}
      </span>
      <span className="label absolute top-3 right-3 bg-vermilion px-2 py-1 !text-white">
        {afterLabel}
      </span>
      <span className="label absolute bottom-3 left-1/2 -translate-x-1/2 bg-ink/75 px-2 py-1 !text-paper">
        drag to compare
      </span>
    </div>
  );
}

/** Mean absolute pixel difference between two images, as a percentage. */
export async function imageDiffPct(a: string, b: string): Promise<number | null> {
  try {
    const load = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    if (!ia || !ib) return null;
    const N = 64;
    const draw = (img: HTMLImageElement) => {
      const c = document.createElement("canvas");
      c.width = N;
      c.height = N;
      const ctx = c.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, N, N);
      return ctx.getImageData(0, 0, N, N).data;
    };
    const da = draw(ia);
    const db = draw(ib);
    if (!da || !db) return null;
    let sum = 0;
    for (let i = 0; i < da.length; i += 4) {
      sum += Math.abs(da[i] - db[i]);
      sum += Math.abs(da[i + 1] - db[i + 1]);
      sum += Math.abs(da[i + 2] - db[i + 2]);
    }
    return Number(((sum / (N * N * 3 * 255)) * 100).toFixed(1));
  } catch {
    return null;
  }
}
