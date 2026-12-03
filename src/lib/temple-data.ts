export type PoseCategory = "seated" | "standing" | "floor" | "restorative";

export type PoseId =
  | "lotus"
  | "easy"
  | "thunderbolt"
  | "forward-fold"
  | "mountain"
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
  label: string;
  sanskrit: string;
  category: PoseCategory;
  cue: string;
  breath: string;
  voiceScript: string;
};

export const POSE_CATEGORIES: { id: "all" | PoseCategory; label: string }[] = [
  { id: "all", label: "All Poses" },
  { id: "seated", label: "Seated & Breath" },
  { id: "standing", label: "Standing & Balance" },
  { id: "floor", label: "Floor & Core" },
  { id: "restorative", label: "Restorative" },
];

export const TEMPLE_POSES: TemplePose[] = [
  {
    id: "lotus",
    label: "Lotus",
    sanskrit: "Padmasana",
    category: "seated",
    cue: "Sit tall through the crown, shoulders soft, palms resting upward on your knees.",
    breath: "Inhale 4s · Exhale 6s",
    voiceScript:
      "Settle into Lotus Pose. Lengthen your spine, relax your jaw and shoulders, and take a slow breath in for four seconds, exhaling gently for six.",
  },
  {
    id: "easy",
    label: "Easy Pose",
    sanskrit: "Sukhasana",
    category: "seated",
    cue: "Cross your shins comfortably, ground both sit bones, and soften your gaze.",
    breath: "Inhale 4s · Hold 2s · Exhale 6s",
    voiceScript:
      "Come into Easy Pose. Ground both sit bones evenly into the mat, lift your chest gently, and let each exhale release tension from your neck.",
  },
  {
    id: "thunderbolt",
    label: "Thunderbolt",
    sanskrit: "Vajrasana",
    category: "seated",
    cue: "Kneel back onto your heels with an upright spine and calm belly breathing.",
    breath: "Steady nasal breath",
    voiceScript:
      "Move into Thunderbolt Pose. Rest your hips over your heels, keep your spine upright, and breathe smoothly into your lower ribs.",
  },
  {
    id: "forward-fold",
    label: "Seated Fold",
    sanskrit: "Paschimottanasana",
    category: "seated",
    cue: "Hinge from the hips over extended legs, lengthening the spine without straining.",
    breath: "Lengthen on inhale · Fold on exhale",
    voiceScript:
      "Extend both legs forward into Seated Forward Fold. Inhale to lengthen your spine, and exhale as you hinge softly from the hips.",
  },
  {
    id: "mountain",
    label: "Mountain",
    sanskrit: "Tadasana",
    category: "standing",
    cue: "Stand rooted through all four corners of both feet, chest open, palms forward.",
    breath: "Deep diaphragmatic breath",
    voiceScript:
      "Stand tall in Mountain Pose. Press evenly through both heels and toes, draw your shoulder blades down, and feel grounded like stone.",
  },
  {
    id: "tree",
    label: "Tree",
    sanskrit: "Vrksasana",
    category: "standing",
    cue: "Balance on one steady leg, place the other foot on calf or inner thigh, hands at heart or overhead.",
    breath: "Steady focus · Smooth breath",
    voiceScript:
      "Enter Tree Pose. Root down through your standing foot, rest your opposite foot above or below the knee, and steady your gaze on one still point.",
  },
  {
    id: "warrior-1",
    label: "Warrior I",
    sanskrit: "Virabhadrasana I",
    category: "standing",
    cue: "Front knee bent over ankle, back heel anchored, arms reaching high toward the lanterns.",
    breath: "Lift on inhale · Sink on exhale",
    voiceScript:
      "Step into Warrior One. Bend your front knee cleanly over your ankle, press your back heel down, and reach both arms upward with calm strength.",
  },
  {
    id: "warrior-2",
    label: "Warrior II",
    sanskrit: "Virabhadrasana II",
    category: "standing",
    cue: "Wide stance, hips open to the side, arms extended wide, gaze past the front fingertips.",
    breath: "Slow 5s rhythmic breath",
    voiceScript:
      "Open into Warrior Two. Keep your torso centered over your hips, stretch your arms wide from shoulder to fingertip, and breathe steadily.",
  },
  {
    id: "triangle",
    label: "Triangle",
    sanskrit: "Trikonasana",
    category: "standing",
    cue: "Both legs straight, reach forward then down to shin while opening your top arm to the sky.",
    breath: "Expand chest on inhale",
    voiceScript:
      "Flow into Triangle Pose. Keep both legs long, hinge sideways over your front hip, and stack your top shoulder cleanly toward the night sky.",
  },
  {
    id: "chair",
    label: "Chair Pose",
    sanskrit: "Utkatasana",
    category: "standing",
    cue: "Sit your hips back as if into a low seat while sweeping both arms beside your ears.",
    breath: "Strong even inhales",
    voiceScript:
      "Lower into Chair Pose. Shift weight into your heels, draw your lower belly in, and lift your chest while reaching both arms up.",
  },
  {
    id: "downward-dog",
    label: "Downward Dog",
    sanskrit: "Adho Mukha Svanasana",
    category: "floor",
    cue: "Press palms wide into the mat, lift your hips high into an inverted V, relax the head.",
    breath: "Long slow exhales",
    voiceScript:
      "Press back into Downward Facing Dog. Spread your fingers wide, lengthen your spine toward the ceiling, and soften your heels toward the mat.",
  },
  {
    id: "cobra",
    label: "Cobra",
    sanskrit: "Bhujangasana",
    category: "floor",
    cue: "Lie prone, press lightly through palms under shoulders, and lift the heart forward.",
    breath: "Open chest on inhale",
    voiceScript:
      "Lower to the mat for Cobra Pose. Keep your elbows softly tucked near your ribs, inhale to lift your chest gently, and keep your neck long.",
  },
  {
    id: "bridge",
    label: "Bridge",
    sanskrit: "Setu Bandhasana",
    category: "floor",
    cue: "Lie on your back with knees bent, press heels down to lift your hips steadily.",
    breath: "Lift on inhale · Hold steady",
    voiceScript:
      "Roll onto your back for Bridge Pose. Plant both feet hip-width apart, press through your heels, and lift your hips evenly.",
  },
  {
    id: "plank",
    label: "Plank",
    sanskrit: "Phalakasana",
    category: "floor",
    cue: "Stack shoulders over wrists, lengthen from crown to heels, keep core quietly engaged.",
    breath: "Even 4s breath",
    voiceScript:
      "Hold a steady Plank. Press the floor away with strong palms, engage your core, and keep one clean line from head to heels.",
  },
  {
    id: "boat",
    label: "Boat Pose",
    sanskrit: "Navasana",
    category: "floor",
    cue: "Balance on your sit bones, lift chest and shins, reach arms forward with a long back.",
    breath: "Steady core breath",
    voiceScript:
      "Come into Boat Pose. Lift your chest tall first, raise your shins parallel to the floor, and breathe calmly without rounding your back.",
  },
  {
    id: "child",
    label: "Child's Pose",
    sanskrit: "Balasana",
    category: "restorative",
    cue: "Hips back toward heels, forehead resting on the mat, arms long or tucked beside you.",
    breath: "Deep back-body breath",
    voiceScript:
      "Rest into Child's Pose. Let your forehead settle onto the mat, widen your knees comfortably, and feel your back expand with each breath.",
  },
  {
    id: "savasana",
    label: "Savasana",
    sanskrit: "Shavasana",
    category: "restorative",
    cue: "Lie flat on your back, feet falling outward, palms open, completely still.",
    breath: "Effortless natural breath",
    voiceScript:
      "Release into Savasana. Let every muscle soften into the temple floor, unclench your jaw, and simply listen to the bells.",
  },
];

export type TempleFlow = {
  id: string;
  kind: "meditation" | "yoga";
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
    summary: "Guided breath meditation inside the sanctum with bells & calm voice cues.",
    poses: ["lotus", "easy", "thunderbolt", "savasana"],
  },
  {
    id: "morning-sun",
    kind: "yoga",
    title: "Morning Sun Flow",
    minutes: 10,
    summary: "Energizing standing + floor sequence to open hips, shoulders, and spine.",
    poses: ["mountain", "chair", "warrior-1", "warrior-2", "triangle", "downward-dog", "cobra", "child"],
  },
  {
    id: "spine-relief",
    kind: "yoga",
    title: "Spine & Posture Relief",
    minutes: 10,
    summary: "Gentle floor & seated sequence for desk stiffness and lower-back ease.",
    poses: ["thunderbolt", "forward-fold", "downward-dog", "cobra", "bridge", "child", "savasana"],
  },
  {
    id: "core-balance",
    kind: "yoga",
    title: "Balance & Core Strength",
    minutes: 12,
    summary: "Controlled balance holds paired with plank and boat stability.",
    poses: ["mountain", "tree", "warrior-2", "plank", "boat", "bridge", "savasana"],
  },
];
