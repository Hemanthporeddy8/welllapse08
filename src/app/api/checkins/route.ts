import { db } from "@/db";
import { checkins } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const items = await db.select().from(checkins).orderBy(desc(checkins.day)).limit(120);
  return Response.json({ items });
}

export async function POST(req: Request) {
  await ensureSeed();
  const body = await req.json();
  const day: string = body.day ?? new Date().toISOString().slice(0, 10);
  if (!body.photo) return Response.json({ error: "photo required" }, { status: 400 });

  const payload = {
    day,
    photo: String(body.photo),
    weightKg: body.weightKg != null && body.weightKg !== "" ? Number(body.weightKg).toFixed(1) : null,
    waistCm: body.waistCm != null && body.waistCm !== "" ? Number(body.waistCm).toFixed(1) : null,
    chestCm: body.chestCm != null && body.chestCm !== "" ? Number(body.chestCm).toFixed(1) : null,
    notes: body.notes ? String(body.notes).slice(0, 500) : null,
  };

  const [item] = await db
    .insert(checkins)
    .values(payload)
    .onConflictDoUpdate({
      target: checkins.day,
      set: {
        photo: payload.photo,
        weightKg: payload.weightKg,
        waistCm: payload.waistCm,
        chestCm: payload.chestCm,
        notes: payload.notes,
      },
    })
    .returning();
  return Response.json({ item });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  await db.delete(checkins).where(eq(checkins.id, id));
  return Response.json({ ok: true });
}
