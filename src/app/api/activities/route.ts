import { db } from "@/db";
import { activities } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const items = await db.select().from(activities).orderBy(desc(activities.doneAt)).limit(300);
  return Response.json({ items });
}

export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json();
  if (!b.name) return Response.json({ error: "name required" }, { status: 400 });
  const [item] = await db
    .insert(activities)
    .values({
      kind: String(b.kind ?? "cardio"),
      name: String(b.name).slice(0, 120),
      kcal: Math.round(Number(b.kcal ?? 0)),
      durationMin: Math.round(Number(b.durationMin ?? 0)),
      steps: Math.round(Number(b.steps ?? 0)),
      detail: b.detail ? String(b.detail).slice(0, 300) : null,
      doneAt: b.doneAt ? new Date(b.doneAt) : new Date(),
    })
    .returning();
  return Response.json({ item });
}
