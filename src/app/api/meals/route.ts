import { db } from "@/db";
import { meals } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const items = await db.select().from(meals).orderBy(desc(meals.eatenAt)).limit(200);
  return Response.json({ items });
}

export async function POST(req: Request) {
  await ensureSeed();
  const b = await req.json();
  if (!b.name || b.kcal == null) return Response.json({ error: "name and kcal required" }, { status: 400 });
  const [item] = await db
    .insert(meals)
    .values({
      name: String(b.name).slice(0, 120),
      kcal: Math.round(Number(b.kcal)),
      protein: Math.round(Number(b.protein ?? 0)),
      carb: Math.round(Number(b.carb ?? 0)),
      fat: Math.round(Number(b.fat ?? 0)),
      confidence: Math.round(Number(b.confidence ?? 100)),
      mealType: String(b.mealType ?? "snack"),
      photo: b.photo ? String(b.photo) : null,
    })
    .returning();
  return Response.json({ item });
}
