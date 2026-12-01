import { db } from "@/db";
import { foods } from "@/db/schema";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureSeed();
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  const { ilike, or } = await import("drizzle-orm");
  const items = await db
    .select()
    .from(foods)
    .where(q ? or(ilike(foods.name, `%${q}%`), ilike(foods.category, `%${q}%`)) : undefined)
    .limit(60);
  return Response.json({ items });
}
