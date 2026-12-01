import { db } from "@/db";
import { checkins, foods, activities, meals, sessions } from "@/db/schema";
import { FOODS } from "@/lib/foods-data";
import { localDay } from "@/lib/days";
import { eq, sql } from "drizzle-orm";

const flagged = globalThis as typeof globalThis & { __proofSeed?: Promise<void> };

function silhouette(dayIndex: number, total: number): string {
  // Deterministic placeholder frame: a studio-lit torso silhouette that
  // changes slightly day to day so comparison + timelapse work on first run.
  const t = dayIndex / Math.max(1, total - 1);
  const lean = 1 - t * 0.045;
  const rot = (dayIndex % 3) - 1;
  const rim = 120 + Math.round(t * 60);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560">
<defs>
<radialGradient id="l" cx="30%" cy="26%" r="82%">
<stop offset="0" stop-color="hsl(32 22% ${rim / 4}%)"/>
<stop offset="1" stop-color="#100d0a"/>
</radialGradient>
<linearGradient id="b" x1="0" y1="0" x2="1" y2="0">
<stop offset="0" stop-color="#e6d3b6"/><stop offset="0.55" stop-color="#9d8a6f"/><stop offset="1" stop-color="#4a3a2c"/>
</linearGradient>
</defs>
<rect width="420" height="560" fill="url(#l)"/>
<g transform="translate(${210 + rot * 4} 300) scale(${lean} 1) translate(-210 -300)">
<path d="M210 96 C 172 96 150 116 146 148 L 134 226 L 146 240 L 160 190 L 166 276 L 174 470 L 200 470 L 207 320 L 213 320 L 220 470 L 246 470 L 254 276 L 260 190 L 274 240 L 286 226 L 274 148 C 270 116 248 96 210 96 Z"
fill="#0d0a08" opacity="0.96"/>
<path d="M210 96 C 172 96 150 116 146 148 L 134 226 L 146 240 L 160 190 L 166 276 L 174 470 L 200 470 L 207 320 L 213 320 L 220 470 L 246 470 L 254 276 L 260 190 L 274 240 L 286 226 L 274 148 C 270 116 248 96 210 96 Z"
fill="none" stroke="#f0e2cd" stroke-opacity="0.55" stroke-width="2.5" transform="translate(-3 0)"/>
<ellipse cx="210" cy="62" rx="34" ry="41" fill="#0d0a08"/>
<ellipse cx="205" cy="62" rx="34" ry="41" fill="none" stroke="#f0e2cd" stroke-opacity="0.5" stroke-width="2.5"/>
</g>
<rect x="0" y="0" width="420" height="560" fill="none" stroke="#000" stroke-opacity="0.5" stroke-width="8"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function ensureSeed(): Promise<void> {
  if (flagged.__proofSeed) return flagged.__proofSeed;
  flagged.__proofSeed = (async () => {
    const foodCount = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(foods);
    if (foodCount[0]?.c === 0) {
      await db.insert(foods).values(FOODS).onConflictDoNothing();
    }

    const existing = await db.select({ day: checkins.day }).from(checkins);
    if (existing.length === 0) {
      const days: (typeof checkins.$inferInsert)[] = [];
      const total = 12;
      for (let i = total - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const idx = total - 1 - i;
        const weight = 82.6 - idx * 0.14 + ((idx * 7) % 3) * 0.1;
        const waist = 89.5 - idx * 0.22;
        days.push({
          day: localDay(d),
          photo: silhouette(idx, total),
          weightKg: weight.toFixed(1),
          waistCm: waist.toFixed(1),
          chestCm: (102 - idx * 0.1).toFixed(1),
          notes:
            idx === 0
              ? "Morning light, fasted, same spot as yesterday."
              : idx % 3 === 0
                ? "Slept badly, holding water."
                : null,
        });
      }
      await db.insert(checkins).values(days).onConflictDoNothing();

      const acts: (typeof activities.$inferInsert)[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        acts.push({
          kind: "walk",
          name: "Morning walk",
          kcal: 210 + ((i * 13) % 60),
          durationMin: 32 + (i % 4) * 5,
          steps: 3400 + ((i * 211) % 1400),
          detail: "riverside loop, 5.4 km/h",
          doneAt: d,
        });
        if (i % 2 === 0) {
          acts.push({
            kind: "cardio",
            name: i % 4 === 0 ? "Jumping Jacks" : "Mountain Climbers",
            kcal: 180 + (i * 17) % 70,
            durationMin: 12,
            steps: 0,
            detail: "4 rounds x 45s",
            doneAt: d,
          });
        }
      }
      await db.insert(activities).values(acts).onConflictDoNothing();

      const now = new Date();
      await db
        .insert(meals)
        .values([
          { name: "Granola & Yoghurt", kcal: 310, protein: 14, carb: 44, fat: 9, mealType: "breakfast", confidence: 94, eatenAt: new Date(now.setHours(8, 15)) },
          { name: "Grain Bowl with Chicken", kcal: 480, protein: 34, carb: 52, fat: 14, mealType: "lunch", confidence: 91, eatenAt: new Date(now.setHours(13, 5)) },
        ])
        .onConflictDoNothing();

      await db
        .insert(sessions)
        .values([
          { kind: "meditation", minutes: 10, pose: "lotus", note: "Morning sit, steady breath.", doneAt: new Date(Date.now() - 86400000) },
          { kind: "meditation", minutes: 15, pose: "tree", note: "Evening, rain on the roof.", doneAt: new Date(Date.now() - 2 * 86400000) },
        ])
        .onConflictDoNothing();
    }
  })().catch((e) => {
    flagged.__proofSeed = Promise.resolve();
    throw e;
  });
  return flagged.__proofSeed;
}

export { eq };
