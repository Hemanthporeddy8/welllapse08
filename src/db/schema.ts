import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  date,
} from "drizzle-orm/pg-core";

export const checkins = pgTable("checkins", {
  id: serial("id").primaryKey(),
  day: date("day").notNull().unique(),
  photo: text("photo").notNull(),
  weightKg: numeric("weight_kg", { precision: 5, scale: 1 }),
  waistCm: numeric("waist_cm", { precision: 5, scale: 1 }),
  chestCm: numeric("chest_cm", { precision: 5, scale: 1 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const meals = pgTable("meals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  kcal: integer("kcal").notNull(),
  protein: integer("protein").notNull().default(0),
  carb: integer("carb").notNull().default(0),
  fat: integer("fat").notNull().default(0),
  confidence: integer("confidence").notNull().default(100),
  mealType: text("meal_type").notNull().default("snack"),
  photo: text("photo"),
  eatenAt: timestamp("eaten_at").defaultNow().notNull(),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // walk | cardio | strength
  name: text("name").notNull(),
  kcal: integer("kcal").notNull().default(0),
  durationMin: integer("duration_min").notNull().default(0),
  steps: integer("steps").notNull().default(0),
  detail: text("detail"),
  doneAt: timestamp("done_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // meditation | yoga
  minutes: integer("minutes").notNull().default(0),
  pose: text("pose"),
  note: text("note"),
  doneAt: timestamp("done_at").defaultNow().notNull(),
});

export const foods = pgTable("foods", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  serving: text("serving").notNull(),
  kcal: integer("kcal").notNull(),
  protein: integer("protein").notNull().default(0),
  carb: integer("carb").notNull().default(0),
  fat: integer("fat").notNull().default(0),
  palette: text("palette").notNull(), // comma separated hex, dominant first
  texture: text("texture").notNull().default("mixed"),
  tags: text("tags").notNull().default(""),
});

export type Checkin = typeof checkins.$inferSelect;
export type Meal = typeof meals.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Food = typeof foods.$inferSelect;
