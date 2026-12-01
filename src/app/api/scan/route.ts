import { db } from "@/db";
import { foods } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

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

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function paletteAvg(palette: string): [number, number, number] {
  const cols = palette.split(",").map((c) => hexToRgb(c.trim()));
  const n = Math.max(1, cols.length);
  return [
    cols.reduce((s, c) => s + c[0], 0) / n,
    cols.reduce((s, c) => s + c[1], 0) / n,
    cols.reduce((s, c) => s + c[2], 0) / n,
  ];
}

// Ranks the food table against colour statistics extracted from the photo.
export async function POST(req: Request) {
  await ensureSeed();
  const body = (await req.json()) as { stats?: Stats; hint?: string };
  const s = body.stats;
  const all = await db.select().from(foods);

  if (!s) {
    return Response.json({
      candidates: all.slice(0, 5).map((f, i) => ({
        ...f,
        score: 0.4 - i * 0.05,
        confidence: Math.round((0.4 - i * 0.05) * 100),
      })),
      dominant: "#b58a52",
    });
  }

  const scored = all.map((f) => {
    const [fr, fg, fb] = paletteAvg(f.palette);
    const dist = Math.sqrt((fr - s.r) ** 2 + (fg - s.g) ** 2 + (fb - s.b) ** 2) / 441.7;

    let textureBonus = 0;
    if (f.texture === "leafy" && s.green > 0.28) textureBonus += 0.22;
    if (f.texture === "fried" && s.warm > 0.45 && s.value < 0.72) textureBonus += 0.18;
    if (f.texture === "grainy" && s.contrast > 0.26) textureBonus += 0.12;
    if (f.texture === "smooth" && s.contrast < 0.2) textureBonus += 0.1;
    if (f.texture === "seared" && (s.dark > 0.4 || s.warm > 0.5)) textureBonus += 0.1;
    if (f.texture === "baked" && s.warm > 0.4) textureBonus += 0.1;

    let hintBonus = 0;
    if (body.hint && (f.category === body.hint || f.tags.includes(body.hint))) hintBonus += 0.25;

    const raw = 1 - dist * 1.35 + textureBonus + hintBonus;
    return { f, raw: Math.max(0.02, raw), dist };
  });

  const total = scored.reduce((sum, x) => sum + x.raw, 0) || 1;
  const ranked = scored.sort((a, b) => b.raw - a.raw).slice(0, 5);
  const best = ranked[0];
  const clarity = best ? best.dist : 1;
  const rankBase = [74, 59, 47, 38, 31];
  const top = ranked.map((x, i) => {
    const share = x.raw / total;
    const bonus = clarity < 0.1 ? 18 : clarity < 0.2 ? 9 : 0;
    const confidence = Math.max(
      9,
      Math.min(97, Math.round(rankBase[i] + bonus + Math.min(8, x.raw * 8))),
    );
    return { ...x.f, score: Number(share.toFixed(3)), confidence };
  });

  const dominant = `#${[s.r, s.g, s.b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
    .join("")}`;

  return Response.json({ candidates: top, dominant });
}
