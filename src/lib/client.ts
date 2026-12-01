import type { Checkin, Meal, Activity, Session, Food } from "@/db/schema";

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return (await res.json()) as T;
}

export const api = {
  checkins: () => json<{ items: Checkin[] }>("/api/checkins"),
  addCheckin: (body: unknown) =>
    json<{ item: Checkin }>("/api/checkins", { method: "POST", body: JSON.stringify(body) }),
  meals: () => json<{ items: Meal[] }>("/api/meals"),
  addMeal: (body: unknown) =>
    json<{ item: Meal }>("/api/meals", { method: "POST", body: JSON.stringify(body) }),
  activities: () => json<{ items: Activity[] }>("/api/activities"),
  addActivity: (body: unknown) =>
    json<{ item: Activity }>("/api/activities", { method: "POST", body: JSON.stringify(body) }),
  sessions: () => json<{ items: Session[] }>("/api/sessions"),
  addSession: (body: unknown) =>
    json<{ item: Session }>("/api/sessions", { method: "POST", body: JSON.stringify(body) }),
  foods: (q = "") => json<{ items: Food[] }>(`/api/foods?q=${encodeURIComponent(q)}`),
  scan: (body: unknown) =>
    json<{ candidates: (Food & { score: number; confidence: number })[]; dominant: string }>(
      "/api/scan",
      { method: "POST", body: JSON.stringify(body) },
    ),
};

export { todayKey, dayLabel, fullDay, shiftDay, localDay, dayOf } from "@/lib/days";
