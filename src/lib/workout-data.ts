export type CardioExercise = {
  name: string;
  kind: string;
  met: number;
  defaultMin: number;
  cue: string;
};

export const CARDIO_EXERCISES: CardioExercise[] = [
  { name: "Jumping Jacks", kind: "jumping-jacks", met: 8.0, defaultMin: 5, cue: "Arms overhead, land on soft knees." },
  { name: "Burpees", kind: "burpee", met: 9.5, defaultMin: 5, cue: "Chest to floor, drive the hips open." },
  { name: "Mountain Climbers", kind: "mountain-climbers", met: 8.0, defaultMin: 5, cue: "Hips low, knees driving to chest." },
  { name: "High Knees", kind: "high-knees", met: 8.5, defaultMin: 5, cue: "Tall spine, quick crisp ground contact." },
  { name: "Jump Rope", kind: "jump-rope", met: 11.0, defaultMin: 8, cue: "Turn from the wrists, light rebound." },
  { name: "Squat Jumps", kind: "squat-jumps", met: 9.0, defaultMin: 5, cue: "Sit back cleanly, absorb softly." },
];

export const BAR_OPTIONS = [
  { label: "Standard Bar (10 kg)", kg: 10 },
  { label: "Olympic Bar (20 kg)", kg: 20 },
  { label: "Dumbbell / Plate Only (0 kg)", kg: 0 },
] as const;

export const PLATE_SIZES = [20, 15, 10, 5, 2.5, 1.25] as const;
export type PlateSize = (typeof PLATE_SIZES)[number];

export type PlateCounts = Record<PlateSize, number>;

export function emptyPlates(): PlateCounts {
  return { 20: 0, 15: 0, 10: 0, 5: 0, 2.5: 0, 1.25: 0 };
}

export function calcPlateWeight(barKg: number, plates: PlateCounts): number {
  let platesTotal = 0;
  for (const size of PLATE_SIZES) {
    platesTotal += size * (plates[size] || 0);
  }
  return Number((barKg + platesTotal).toFixed(2));
}

export type StrengthExercise = {
  name: string;
  kind: string;
  met: number;
  defaultSets: number;
  defaultReps: number;
  isBodyweight?: boolean;
  defaultBarKg: number;
  defaultPlates: Partial<PlateCounts>;
  cue: string;
};

export const STRENGTH_EXERCISES: StrengthExercise[] = [
  {
    name: "Back Squat",
    kind: "squat",
    met: 5.5,
    defaultSets: 3,
    defaultReps: 8,
    defaultBarKg: 10,
    defaultPlates: { 5: 2 }, // 10 + 10 = 20kg realistic beginner load
    cue: "Brace your core, push knees slightly outward, descend under control.",
  },
  {
    name: "Deadlift",
    kind: "deadlift",
    met: 6.0,
    defaultSets: 3,
    defaultReps: 6,
    defaultBarKg: 10,
    defaultPlates: { 10: 2 }, // 10 + 20 = 30kg realistic everyday starting load
    cue: "Flat neutral spine, push floor away through heels, lock out smoothly.",
  },
  {
    name: "Bench Press",
    kind: "bench-press",
    met: 5.0,
    defaultSets: 3,
    defaultReps: 8,
    defaultBarKg: 10,
    defaultPlates: { 5: 2 }, // 20kg
    cue: "Shoulder blades tucked into bench, lower gently to mid-chest.",
  },
  {
    name: "Bent-Over Row",
    kind: "row",
    met: 5.0,
    defaultSets: 3,
    defaultReps: 10,
    defaultBarKg: 0,
    defaultPlates: { 5: 2, 2.5: 2 }, // 15kg total dumbbell/plates
    cue: "Hinge cleanly at hips, pull elbows past ribs without jerking.",
  },
  {
    name: "Overhead Press",
    kind: "bench-press",
    met: 5.5,
    defaultSets: 3,
    defaultReps: 8,
    defaultBarKg: 10,
    defaultPlates: { 2.5: 2 }, // 15kg
    cue: "Tight glutes and ribs, press straight overhead cleanly.",
  },
  {
    name: "Plank",
    kind: "plank",
    met: 3.2,
    defaultSets: 3,
    defaultReps: 45, // 45s hold
    isBodyweight: true,
    defaultBarKg: 0,
    defaultPlates: {},
    cue: "Elbows under shoulders, ribs tucked, hold steady without hip sag.",
  },
];
