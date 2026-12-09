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

export type WorkoutVariation = {
  id: string;
  label: string;
  tempoNote: string;
  speedMul: number;
  pauseBottom: boolean;
};

export const WORKOUT_VARIATIONS: WorkoutVariation[] = [
  { id: "standard", label: "01 · Standard Form", tempoNote: "Controlled 2s down · 2s up", speedMul: 1.0, pauseBottom: false },
  { id: "slow-eccentric", label: "02 · Slow Eccentric", tempoNote: "3s slow lower · 1s drive", speedMul: 0.65, pauseBottom: false },
  { id: "explosive", label: "03 · Explosive Power", tempoNote: "Fast drive · controlled return", speedMul: 1.45, pauseBottom: false },
  { id: "paused", label: "04 · Paused Bottom", tempoNote: "Hold 1.5s at peak tension", speedMul: 0.85, pauseBottom: true },
  { id: "tempo-burn", label: "05 · High-Rep Pump", tempoNote: "Continuous rhythmic flow", speedMul: 1.3, pauseBottom: false },
  { id: "isometric", label: "06 · Isometric Hold", tempoNote: "Static mid-range tension", speedMul: 0.25, pauseBottom: true },
  { id: "pulse", label: "07 · 1.5 Rep Pulse", tempoNote: "Deepen + pulse before lockout", speedMul: 1.15, pauseBottom: true },
  { id: "unilateral", label: "08 · Alternating Focus", tempoNote: "Balanced left-right control", speedMul: 0.95, pauseBottom: false },
  { id: "mobility", label: "09 · Mobility Warmup", tempoNote: "Light smooth full range", speedMul: 0.8, pauseBottom: false },
  { id: "heavy-peak", label: "10 · Heavy Bracing", tempoNote: "Deliberate braced reps", speedMul: 0.72, pauseBottom: true },
];

export const STRENGTH_EXERCISES: StrengthExercise[] = [
  {
    name: "Back Squat",
    kind: "squat",
    met: 5.5,
    defaultSets: 3,
    defaultReps: 8,
    defaultBarKg: 10,
    defaultPlates: { 5: 2 },
    cue: "Brace your core, push knees slightly outward, descend under control.",
  },
  {
    name: "Deadlift",
    kind: "deadlift",
    met: 6.0,
    defaultSets: 3,
    defaultReps: 6,
    defaultBarKg: 10,
    defaultPlates: { 10: 2 },
    cue: "Flat neutral spine, push floor away through heels, lock out smoothly.",
  },
  {
    name: "Bench Press",
    kind: "bench-press",
    met: 5.0,
    defaultSets: 3,
    defaultReps: 8,
    defaultBarKg: 10,
    defaultPlates: { 5: 2 },
    cue: "Shoulder blades tucked into bench, lower gently to mid-chest.",
  },
  {
    name: "Bent-Over Row",
    kind: "row",
    met: 5.0,
    defaultSets: 3,
    defaultReps: 10,
    defaultBarKg: 0,
    defaultPlates: { 5: 2, 2.5: 2 },
    cue: "Hinge cleanly at hips, pull elbows past ribs without jerking.",
  },
  {
    name: "Overhead Press",
    kind: "overhead-press",
    met: 5.5,
    defaultSets: 3,
    defaultReps: 8,
    defaultBarKg: 10,
    defaultPlates: { 2.5: 2 },
    cue: "Tight glutes and ribs, press straight overhead cleanly.",
  },
  {
    name: "Push-Up",
    kind: "push-up",
    met: 4.5,
    defaultSets: 3,
    defaultReps: 12,
    isBodyweight: true,
    defaultBarKg: 0,
    defaultPlates: {},
    cue: "Hands under shoulders, body straight, lower chest cleanly to floor.",
  },
  {
    name: "Forward Lunge",
    kind: "lunge",
    met: 5.0,
    defaultSets: 3,
    defaultReps: 10,
    defaultBarKg: 0,
    defaultPlates: { 5: 2 },
    cue: "Step forward with tall torso, drop back knee softly, drive back up.",
  },
  {
    name: "Bicep Curl",
    kind: "curl",
    met: 3.8,
    defaultSets: 3,
    defaultReps: 12,
    defaultBarKg: 0,
    defaultPlates: { 5: 2 },
    cue: "Elbows pinned to sides, curl smoothly without swinging shoulders.",
  },
  {
    name: "Goblet Squat",
    kind: "goblet-squat",
    met: 5.2,
    defaultSets: 3,
    defaultReps: 10,
    defaultBarKg: 0,
    defaultPlates: { 10: 1 },
    cue: "Hold weight at chest, sit deep between knees, keep chest proud.",
  },
  {
    name: "Plank Hold",
    kind: "plank",
    met: 3.2,
    defaultSets: 3,
    defaultReps: 45,
    isBodyweight: true,
    defaultBarKg: 0,
    defaultPlates: {},
    cue: "Elbows under shoulders, ribs tucked, hold steady without hip sag.",
  },
];
