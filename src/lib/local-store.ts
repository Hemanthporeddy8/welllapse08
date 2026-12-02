import type { Activity, Checkin, Food, Meal, Session } from "@/db/schema";
import { localDay } from "@/lib/days";
import { FOODS } from "@/lib/foods-data";
import { clearUserProfile } from "@/lib/profile";

const DB_NAME = "welllapse-local";
const DB_VERSION = 1;
const STORE_CHECKINS = "checkins";
const STORE_MEALS = "meals";
const STORE_ACTIVITIES = "activities";
const STORE_SESSIONS = "sessions";
const STORE_META = "meta";

export const STORE_UPDATED_EVENT = "welllapse:store-updated";

type ScanStats = {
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

type MetaRecord = { key: string; value: string };

const memoryStores: Record<string, Map<string | number, unknown>> = {
  [STORE_CHECKINS]: new Map(),
  [STORE_MEALS]: new Map(),
  [STORE_ACTIVITIES]: new Map(),
  [STORE_SESSIONS]: new Map(),
  [STORE_META]: new Map(),
};
let memoryAutoId = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;
let seedPromise: Promise<void> | null = null;

function notifyUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT));
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHECKINS)) {
          db.createObjectStore(STORE_CHECKINS, { keyPath: "day" });
        }
        if (!db.objectStoreNames.contains(STORE_MEALS)) {
          db.createObjectStore(STORE_MEALS, { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(STORE_ACTIVITIES)) {
          db.createObjectStore(STORE_ACTIVITIES, { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  if (!db) {
    return Array.from(memoryStores[storeName].values()) as T[];
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function getMeta(key: string): Promise<string | null> {
  const db = await openDb();
  if (!db) {
    const rec = memoryStores[STORE_META].get(key) as MetaRecord | undefined;
    return rec?.value ?? null;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_META, "readonly");
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve((req.result as MetaRecord | undefined)?.value ?? null);
    req.onerror = () => resolve(null);
  });
}

async function setMeta(key: string, value: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryStores[STORE_META].set(key, { key, value });
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, "readwrite");
    tx.objectStore(STORE_META).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function putRecord<T extends Record<string, unknown>>(
  storeName: string,
  value: T,
  keyField?: keyof T,
): Promise<T> {
  const db = await openDb();
  if (!db) {
    const copy = { ...value };
    if (keyField && copy[keyField] == null) {
      copy[keyField] = memoryAutoId++ as T[keyof T];
    }
    const mapKey = (keyField ? copy[keyField] : (copy as { day?: string }).day) as string | number;
    memoryStores[storeName].set(mapKey, copy);
    return copy;
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    let assignedKey: IDBValidKey | undefined;
    req.onsuccess = () => {
      assignedKey = req.result;
    };
    tx.oncomplete = () => {
      if (keyField && value[keyField] == null && assignedKey != null) {
        resolve({ ...value, [keyField]: Number(assignedKey) });
      } else {
        resolve(value);
      }
    };
    tx.onerror = () => reject(tx.error);
  });
}

async function addRecord<T extends Record<string, unknown>>(
  storeName: string,
  value: Omit<T, "id">,
): Promise<T> {
  const db = await openDb();
  if (!db) {
    const id = memoryAutoId++;
    const record = { ...value, id } as unknown as T;
    memoryStores[storeName].set(id, record);
    return record;
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).add(value);
    let id = 0;
    req.onsuccess = () => {
      id = Number(req.result);
    };
    tx.oncomplete = () => resolve({ ...value, id } as unknown as T);
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryStores[storeName].delete(key as string | number);
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function ensureLocalSeed(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const cleaned = await getMeta("clean_v2");
    if (cleaned === "1") return;

    // One-time cleanup of auto-seeded v1 dummy records while keeping real user data intact
    const wasV1Seeded = await getMeta("seeded");
    if (wasV1Seeded === "1") {
      const existingCheckins = await getAllFromStore<Checkin>(STORE_CHECKINS);
      for (const c of existingCheckins) {
        if (typeof c.photo === "string" && c.photo.startsWith("data:image/svg+xml")) {
          await deleteFromStore(STORE_CHECKINS, c.day);
        }
      }

      const existingActivities = await getAllFromStore<Activity>(STORE_ACTIVITIES);
      for (const a of existingActivities) {
        if (a.detail === "riverside loop, 5.4 km/h" || a.detail === "4 rounds x 45s") {
          await deleteFromStore(STORE_ACTIVITIES, a.id);
        }
      }

      const existingMeals = await getAllFromStore<Meal>(STORE_MEALS);
      for (const m of existingMeals) {
        if (
          m.photo == null &&
          ((m.name === "Granola & Yoghurt" && m.kcal === 310) ||
            (m.name === "Grain Bowl with Chicken" && m.kcal === 480))
        ) {
          await deleteFromStore(STORE_MEALS, m.id);
        }
      }

      const existingSessions = await getAllFromStore<Session>(STORE_SESSIONS);
      for (const s of existingSessions) {
        if (
          s.note === "Morning sit, steady breath." ||
          s.note === "Evening, rain on the roof."
        ) {
          await deleteFromStore(STORE_SESSIONS, s.id);
        }
      }
    }

    await setMeta("seeded", "1");
    await setMeta("clean_v2", "1");
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

const FOOD_CATALOG: Food[] = FOODS.map((f, index) => ({
  id: index + 1,
  name: f.name,
  category: f.category,
  serving: f.serving,
  kcal: f.kcal,
  protein: f.protein,
  carb: f.carb,
  fat: f.fat,
  palette: f.palette,
  texture: f.texture,
  tags: f.tags,
}));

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

export const localStore = {
  async checkins(): Promise<{ items: Checkin[] }> {
    await ensureLocalSeed();
    const items = await getAllFromStore<Checkin>(STORE_CHECKINS);
    items.sort((a, b) => b.day.localeCompare(a.day));
    return { items: items.slice(0, 120) };
  },

  async addCheckin(raw: Record<string, unknown>): Promise<{ item: Checkin }> {
    await ensureLocalSeed();
    const day = typeof raw.day === "string" && raw.day ? raw.day : localDay();
    if (!raw.photo) throw new Error("photo required");

    const existing = await getAllFromStore<Checkin>(STORE_CHECKINS);
    const prev = existing.find((c) => c.day === day);

    const item: Checkin = {
      id: prev?.id ?? Date.now(),
      day,
      photo: String(raw.photo),
      weightKg:
        raw.weightKg != null && raw.weightKg !== "" ? Number(raw.weightKg).toFixed(1) : null,
      waistCm: raw.waistCm != null && raw.waistCm !== "" ? Number(raw.waistCm).toFixed(1) : null,
      chestCm: raw.chestCm != null && raw.chestCm !== "" ? Number(raw.chestCm).toFixed(1) : null,
      notes: raw.notes ? String(raw.notes).slice(0, 500) : null,
      createdAt: new Date(),
    };

    await putRecord(STORE_CHECKINS, item);
    notifyUpdated();
    return { item };
  },

  async meals(): Promise<{ items: Meal[] }> {
    await ensureLocalSeed();
    const items = await getAllFromStore<Meal>(STORE_MEALS);
    items.sort((a, b) => new Date(b.eatenAt).getTime() - new Date(a.eatenAt).getTime());
    return { items: items.slice(0, 200) };
  },

  async addMeal(raw: Record<string, unknown>): Promise<{ item: Meal }> {
    await ensureLocalSeed();
    if (!raw.name || raw.kcal == null) throw new Error("name and kcal required");
    const item = await addRecord<Meal>(STORE_MEALS, {
      name: String(raw.name).slice(0, 120),
      kcal: Math.round(Number(raw.kcal)),
      protein: Math.round(Number(raw.protein ?? 0)),
      carb: Math.round(Number(raw.carb ?? 0)),
      fat: Math.round(Number(raw.fat ?? 0)),
      confidence: Math.round(Number(raw.confidence ?? 100)),
      mealType: String(raw.mealType ?? "snack"),
      photo: raw.photo ? String(raw.photo) : null,
      eatenAt: raw.eatenAt ? new Date(String(raw.eatenAt)) : new Date(),
    });
    notifyUpdated();
    return { item };
  },

  async activities(): Promise<{ items: Activity[] }> {
    await ensureLocalSeed();
    const items = await getAllFromStore<Activity>(STORE_ACTIVITIES);
    items.sort((a, b) => new Date(b.doneAt).getTime() - new Date(a.doneAt).getTime());
    return { items: items.slice(0, 300) };
  },

  async addActivity(raw: Record<string, unknown>): Promise<{ item: Activity }> {
    await ensureLocalSeed();
    if (!raw.name) throw new Error("name required");
    const item = await addRecord<Activity>(STORE_ACTIVITIES, {
      kind: String(raw.kind ?? "cardio"),
      name: String(raw.name).slice(0, 120),
      kcal: Math.round(Number(raw.kcal ?? 0)),
      durationMin: Math.round(Number(raw.durationMin ?? 0)),
      steps: Math.round(Number(raw.steps ?? 0)),
      detail: raw.detail ? String(raw.detail).slice(0, 300) : null,
      doneAt: raw.doneAt ? new Date(String(raw.doneAt)) : new Date(),
    });
    notifyUpdated();
    return { item };
  },

  async sessions(): Promise<{ items: Session[] }> {
    await ensureLocalSeed();
    const items = await getAllFromStore<Session>(STORE_SESSIONS);
    items.sort((a, b) => new Date(b.doneAt).getTime() - new Date(a.doneAt).getTime());
    return { items: items.slice(0, 200) };
  },

  async addSession(raw: Record<string, unknown>): Promise<{ item: Session }> {
    await ensureLocalSeed();
    const item = await addRecord<Session>(STORE_SESSIONS, {
      kind: String(raw.kind ?? "meditation"),
      minutes: Math.round(Number(raw.minutes ?? 0)),
      pose: raw.pose ? String(raw.pose) : null,
      note: raw.note ? String(raw.note).slice(0, 300) : null,
      doneAt: raw.doneAt ? new Date(String(raw.doneAt)) : new Date(),
    });
    notifyUpdated();
    return { item };
  },

  async foods(q = ""): Promise<{ items: Food[] }> {
    const query = q.trim().toLowerCase();
    const items = query
      ? FOOD_CATALOG.filter(
          (f) =>
            f.name.toLowerCase().includes(query) || f.category.toLowerCase().includes(query),
        )
      : FOOD_CATALOG;
    return { items: items.slice(0, 60) };
  },

  async scan(body: {
    stats?: ScanStats;
    hint?: string;
  }): Promise<{
    candidates: (Food & { score: number; confidence: number })[];
    dominant: string;
  }> {
    const s = body?.stats;
    if (!s) {
      return {
        candidates: FOOD_CATALOG.slice(0, 5).map((f, i) => ({
          ...f,
          score: 0.4 - i * 0.05,
          confidence: Math.round((0.4 - i * 0.05) * 100),
        })),
        dominant: "#b58a52",
      };
    }

    const scored = FOOD_CATALOG.map((f) => {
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
    const candidates = ranked.map((x, i) => {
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

    return { candidates, dominant };
  },

  async clearAll(): Promise<void> {
    const db = await openDb();
    for (const name of [STORE_CHECKINS, STORE_MEALS, STORE_ACTIVITIES, STORE_SESSIONS]) {
      memoryStores[name].clear();
    }
    if (db) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(
          [STORE_CHECKINS, STORE_MEALS, STORE_ACTIVITIES, STORE_SESSIONS],
          "readwrite",
        );
        tx.objectStore(STORE_CHECKINS).clear();
        tx.objectStore(STORE_MEALS).clear();
        tx.objectStore(STORE_ACTIVITIES).clear();
        tx.objectStore(STORE_SESSIONS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    clearUserProfile();
    await setMeta("seeded", "1");
    await setMeta("clean_v2", "1");
    seedPromise = Promise.resolve();
    notifyUpdated();
  },
};
