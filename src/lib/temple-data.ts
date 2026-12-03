export type PracticeKind = "meditation" | "yoga";
export type PoseCategory = "seated" | "breath" | "standing" | "floor" | "restorative";

export type PoseId =
  | "lotus"
  | "easy"
  | "anjali-sit"
  | "pranayama"
  | "thunderbolt"
  | "forward-fold"
  | "mountain"
  | "sun-reach"
  | "tree"
  | "warrior-1"
  | "warrior-2"
  | "triangle"
  | "chair"
  | "downward-dog"
  | "cobra"
  | "bridge"
  | "plank"
  | "boat"
  | "child"
  | "savasana";

export type TemplePose = {
  id: PoseId;
  mode: PracticeKind | "both";
  label: string;
  sanskrit: string;
  category: PoseCategory;
  cue: string;
  breath: string;
  voiceScript: string;
};

export const MEDITATION_CATEGORIES: { id: "all" | PoseCategory; label: string }[] = [
  { id: "all", label: "All Meditation" },
  { id: "seated", label: "Seated Stillness" },
  { id: "breath", label: "Pranayama Breath" },
  { id: "restorative", label: "Deep Rest" },
];

export const YOGA_CATEGORIES: { id: "all" | PoseCategory; label: string }[] = [
  { id: "all", label: "All Yoga" },
  { id: "standing", label: "Standing & Flow" },
  { id: "floor", label: "Floor & Core" },
  { id: "seated", label: "Seated Stretch" },
  { id: "restorative", label: "Recovery" },
];

export const TEMPLE_POSES: TemplePose[] = [
  {
    id: "lotus",
    mode: "meditation",
    label: "Lotus",
    sanskrit: "Padmasana",
    category: "seated",
    cue: "Sit tall through the crown, shoulders soft, palms resting upward in Chin Mudra.",
    breath: "Inhale 4s · Exhale 6s",
    voiceScript:
      "Settle into Lotus Pose. Lengthen your spine, soften your shoulders away from your ears, and take a slow breath in for four seconds, exhaling gently for six.",
  },
  {
    id: "easy",
    mode: "meditation",
    label: "Easy Pose",
    sanskrit: "Sukhasana",
    category: "seated",
    cue: "Cross your shins comfortably, ground both sit bones, and rest hands softly on knees.",
    breath: "Inhale 4s · Hold 2s · Exhale 6s",
    voiceScript:
      "Come into Easy Pose. Ground both sit bones evenly into the temple mat, lift your chest lightly, and let each exhale quiet your mind.",
  },
  {
    id: "anjali-sit",
    mode: "meditation",
    label: "Heart Prayer Sit",
    sanskrit: "Anjali Dhyana",
    category: "breath",
    cue: "Palms pressed together at heart center, subtle bow of the chin in gratitude.",
    breath: "Slow 5s Heart Breath",
    voiceScript:
      "Bring both palms softly together at your heart center in Anjali Mudra. Feel the warmth between your hands and breathe slowly into the middle of your chest.",
  },
  {
    id: "pranayama",
    mode: "meditation",
    label: "Alternate Nostril",
    sanskrit: "Nadi Shodhana",
    category: "breath",
    cue: "Right hand lifted toward the brow for balanced nasal breath rhythm.",
    breath: "4s Left · Hold · 4s Right",
    voiceScript:
      "Begin Nadi Shodhana Pranayama. Raise your right hand toward the brow center, keep your left palm open on your knee, and guide smooth balanced breaths from side to side.",
  },
  {
    id: "thunderbolt",
    mode: "meditation",
    label: "Thunderbolt",
    sanskrit: "Vajrasana",
    category: "seated",
    cue: "Kneel back onto your heels with an upright spine and steady belly breathing.",
    breath: "Steady nasal breath",
    voiceScript:
      "Move into Thunderbolt Pose. Rest your hips cleanly over your heels, stack your spine tall, and breathe effortlessly into your lower belly.",
  },
  {
    id: "sun-reach",
    mode: "yoga",
    label: "Upward Salute",
    sanskrit: "Urdhva Hastasana",
    category: "standing",
    cue: "Sweep both arms skyward, open your ribs, and lengthen the whole front body.",
    breath: "Full Inhale Reach",
    voiceScript:
      "Inhale as you sweep both arms skyward into Upward Salute. Root firmly through your feet, lift your ribs away from your hips, and open your chest.",
  },
  {
    id: "mountain",
    mode: "yoga",
    label: "Mountain",
    sanskrit: "Tadasana",
    category: "standing",
    cue: "Stand rooted through all four corners of both feet, chest open, shoulders relaxed.",
    breath: "Deep diaphragmatic breath",
    voiceScript:
      "Stand tall in Mountain Pose. Press evenly through both heels and toes, draw your shoulder blades softly down, and align ears over shoulders.",
  },
  {
    id: "tree",
    mode: "yoga",
    label: "Tree",
    sanskrit: "Vrksasana",
    category: "standing",
    cue: "Balance on one steady leg, place opposite foot to calf or inner thigh, arms lifted.",
    breath: "Steady focus · Smooth breath",
    voiceScript:
      "Rise into Tree Pose. Root down through your standing foot, rest your opposite foot above or below the knee, and lengthen your arms tall overhead.",
  },
  {
    id: "warrior-1",
    mode: "yoga",
    label: "Warrior I",
    sanskrit: "Virabhadrasana I",
    category: "standing",
    cue: "Front knee bent over ankle, back heel anchored, arms reaching high toward the sanctum.",
    breath: "Lift on inhale · Sink on exhale",
    voiceScript:
      "Step strongly into Warrior One. Bend your front knee cleanly over your ankle, press your back heel down, and reach both arms upward.",
  },
  {
    id: "warrior-2",
    mode: "yoga",
    label: "Warrior II",
    sanskrit: "Virabhadrasana II",
    category: "standing",
    cue: "Wide stance, hips open, arms extended horizon-wide, gaze over front fingertips.",
    breath: "Slow 5s rhythmic breath",
    voiceScript:
      "Open wide into Warrior Two. Sink evenly between your legs, stretch both arms from heart to fingertip, and breathe steadily over your front hand.",
  },
  {
    id: "triangle",
    mode: "yoga",
    label: "Triangle",
    sanskrit: "Trikonasana",
    category: "standing",
    cue: "Both legs long, reach forward then lower to your shin while opening top arm high.",
    breath: "Expand chest on inhale",
    voiceScript:
      "Extend into Triangle Pose. Keep both legs straight without locking the knee, lengthen sideways over your hip, and open your top shoulder to the sky.",
  },
  {
    id: "chair",
    mode: "yoga",
    label: "Chair Pose",
    sanskrit: "Utkatasana",
    category: "standing",
    cue: "Sit your hips back into an invisible seat while sweeping both arms beside your ears.",
    breath: "Strong even inhales",
    voiceScript:
      "Sink into Chair Pose. Shift weight back into your heels, draw your lower ribs in, and lift your chest while reaching both arms cleanly overhead.",
  },
  {
    id: "forward-fold",
    mode: "yoga",
    label: "Seated Fold",
    sanskrit: "Paschimottanasana",
    category: "seated",
    cue: "Hinge cleanly from the hips over extended legs without rounding the neck.",
    breath: "Lengthen on inhale · Fold on exhale",
    voiceScript:
      "Extend both legs forward into Seated Forward Fold. Inhale to lengthen out of your pelvis, then hinge calmly forward on each exhale.",
  },
  {
    id: "downward-dog",
    mode: "yoga",
    label: "Downward Dog",
    sanskrit: "Adho Mukha Svanasana",
    category: "floor",
    cue: "Press palms wide into the mat, lift your hips high into an inverted V, soften heels.",
    breath: "Long slow exhales",
    voiceScript:
      "Press back into Downward Facing Dog. Spread your palms evenly, send your hips high and back, and release your neck between your arms.",
  },
  {
    id: "cobra",
    mode: "yoga",
    label: "Cobra",
    sanskrit: "Bhujangasana",
    category: "floor",
    cue: "Lie prone, press lightly through palms under shoulders, and lift heart forward.",
    breath: "Open chest on inhale",
    voiceScript:
      "Lower onto your belly for Cobra Pose. Hug elbows toward your ribs, press lightly through your palms, and draw your collarbones open.",
  },
  {
    id: "bridge",
    mode: "yoga",
    label: "Bridge",
    sanskrit: "Setu Bandhasana",
    category: "floor",
    cue: "Lie back with knees bent, drive through both heels to lift hips steadily.",
    breath: "Lift on inhale · Hold steady",
    voiceScript:
      "Plant both feet hip-width apart for Bridge Pose. Press strongly through your heels and roll your hips upward as your chest opens.",
  },
  {
    id: "plank",
    mode: "yoga",
    label: "Plank",
    sanskrit: "Phalakasana",
    category: "floor",
    cue: "Stack shoulders directly over wrists, lengthen from crown to heels, core steady.",
    breath: "Even 4s breath",
    voiceScript:
      "Hold steady in Plank Pose. Press the mat away with active shoulders, engage your core, and maintain one straight line from head to heels.",
  },
  {
    id: "boat",
    mode: "yoga",
    label: "Boat Pose",
    sanskrit: "Navasana",
    category: "floor",
    cue: "Balance on your sit bones, lift shins parallel to floor, reach arms straight ahead.",
    breath: "Steady core breath",
    voiceScript:
      "Lift into Boat Pose. Draw your sternum high first, float your shins smoothly upward, and breathe calmly through your core.",
  },
  {
    id: "child",
    mode: "both",
    label: "Child's Pose",
    sanskrit: "Balasana",
    category: "restorative",
    cue: "Settle hips onto heels, forehead toward the mat, arms resting calmly forward.",
    breath: "Deep back-body breath",
    voiceScript:
      "Release into Child's Pose. Rest your hips toward your heels, soften your shoulders, and breathe smoothly into your back ribs.",
  },
  {
    id: "savasana",
    mode: "both",
    label: "Savasana",
    sanskrit: "Shavasana",
    category: "restorative",
    cue: "Lie completely flat on your back, feet soft outward, palms turned toward the sky.",
    breath: "Effortless natural breath",
    voiceScript:
      "Surrender into Savasana. Let every muscle melt into the temple stone floor, unclench your jaw, and simply rest in stillness.",
  },
];

export type TempleFlow = {
  id: string;
  kind: PracticeKind;
  title: string;
  minutes: number;
  summary: string;
  poses: PoseId[];
};

export const TEMPLE_FLOWS: TempleFlow[] = [
  {
    id: "stillness",
    kind: "meditation",
    title: "Temple Stillness Sit",
    minutes: 10,
    summary: "Classic silent sanctum meditation shifting calmly from Lotus through heart mudra.",
    poses: ["lotus", "anjali-sit", "easy", "lotus"],
  },
  {
    id: "pranayama-balance",
    kind: "meditation",
    title: "Pranayama & Breath Clearing",
    minutes: 5,
    summary: "Alternate nostril breathwork & grounded kneeling stillness to calm your nervous system.",
    poses: ["easy", "pranayama", "anjali-sit", "thunderbolt"],
  },
  {
    id: "nidra-rest",
    kind: "meditation",
    title: "Deep Rest Yoga Nidra",
    minutes: 15,
    summary: "Evening nervous-system downshift from gentle seated unwinding to full Savasana.",
    poses: ["easy", "child", "savasana"],
  },
  {
    id: "morning-sun",
    kind: "yoga",
    title: "Morning Sun Vinyasa",
    minutes: 10,
    summary: "Continuous Sun Salutation + Warrior flow waking up shoulders, hips, and spine.",
    poses: ["mountain", "sun-reach", "warrior-1", "warrior-2", "triangle", "downward-dog", "cobra", "child"],
  },
  {
    id: "spine-relief",
    kind: "yoga",
    title: "Spine & Posture Relief",
    minutes: 10,
    summary: "Seated forward fold, cobra, downward dog, and bridge for back mobility.",
    poses: ["sun-reach", "forward-fold", "downward-dog", "cobra", "bridge", "child", "savasana"],
  },
  {
    id: "core-balance",
    kind: "yoga",
    title: "Balance & Core Strength",
    minutes: 10,
    summary: "Standing focus with Tree & Chair paired with steady Plank and Boat stability.",
    poses: ["mountain", "tree", "chair", "plank", "boat", "savasana"],
  },
];
