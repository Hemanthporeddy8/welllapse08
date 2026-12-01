import type { Checkin, Meal, Activity, Session, Food } from "@/db/schema";
import { localStore } from "@/lib/local-store";

export const api = {
  checkins: (): Promise<{ items: Checkin[] }> => localStore.checkins(),
  addCheckin: (body: Record<string, unknown>): Promise<{ item: Checkin }> =>
    localStore.addCheckin(body),
  meals: (): Promise<{ items: Meal[] }> => localStore.meals(),
  addMeal: (body: Record<string, unknown>): Promise<{ item: Meal }> => localStore.addMeal(body),
  activities: (): Promise<{ items: Activity[] }> => localStore.activities(),
  addActivity: (body: Record<string, unknown>): Promise<{ item: Activity }> =>
    localStore.addActivity(body),
  sessions: (): Promise<{ items: Session[] }> => localStore.sessions(),
  addSession: (body: Record<string, unknown>): Promise<{ item: Session }> =>
    localStore.addSession(body),
  foods: (q = ""): Promise<{ items: Food[] }> => localStore.foods(q),
  scan: (body: {
    stats?: {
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
    hint?: string;
  }): Promise<{
    candidates: (Food & { score: number; confidence: number })[];
    dominant: string;
  }> => localStore.scan(body),
};

export { todayKey, dayLabel, fullDay, shiftDay, localDay, dayOf } from "@/lib/days";
