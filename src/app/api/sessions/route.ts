import { db } from "@/db";
import { sessions, foods } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { desc, ilike, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeed();
  const { searchParams } = new URL(req.url);
  if (searchParams.get("resource") === "foods") {
    const q = searchParams.get("q") ?? "";
    const items = await db
      .select()
      .from(foods)
      .where(q ? or(ilike(foods.name, `%${q}%`), ilike(foods.category, `%${q}%`)) : undefined)
      .limit(60);
    return Response.json({ items });
  }
  const items = await db.select().from(sessions).orderBy(desc(sessions.doneAt)).limit(200);
  return Response.json({ items });
}

export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json();
  const [item] = await db
    .insert(sessions)
    .values({
      kind: String(b.kind ?? "meditation"),
      minutes: Math.round(Number(b.minutes ?? 0)),
      pose: b.pose ? String(b.pose) : null,
      note: b.note ? String(b.note).slice(0, 300) : null,
    })
    .returning();
  return Response.json({ item });
}
