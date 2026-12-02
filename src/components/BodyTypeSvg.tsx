import type { BodyType } from "@/lib/profile";

export default function BodyTypeSvg({
  type,
  active,
}: {
  type: BodyType;
  active?: boolean;
}) {
  const fill = active ? "#17140f" : "#5a544a";
  const accent = active ? "#e03c1f" : "#2c6f63";

  // Proportions per body type inside a clean 120x160 editorial frame
  const shape = (() => {
    switch (type) {
      case "ectomorph":
        return {
          shoulderW: 22,
          waistW: 13,
          hipW: 16,
          armW: 6,
          legW: 8,
        };
      case "mesomorph":
        return {
          shoulderW: 30,
          waistW: 16,
          hipW: 20,
          armW: 8,
          legW: 11,
        };
      case "recomp":
        return {
          shoulderW: 25,
          waistW: 22,
          hipW: 23,
          armW: 7.5,
          legW: 10,
        };
      case "endomorph":
        return {
          shoulderW: 31,
          waistW: 27,
          hipW: 29,
          armW: 9.5,
          legW: 13,
        };
    }
  })();

  const cx = 60;
  const sL = cx - shape.shoulderW;
  const sR = cx + shape.shoulderW;
  const wL = cx - shape.waistW;
  const wR = cx + shape.waistW;
  const hL = cx - shape.hipW;
  const hR = cx + shape.hipW;

  const torsoPath = `
    M ${sL} 42
    Q ${cx} 36 ${sR} 42
    L ${wR} 76
    L ${hR} 96
    L ${hL} 96
    L ${wL} 76
    Z
  `;

  return (
    <svg viewBox="0 0 120 160" className="block h-28 w-full bg-paper" aria-hidden="true">
      {/* Measurement guide lines */}
      <line x1={18} y1={42} x2={102} y2={42} stroke={accent} strokeOpacity={0.28} strokeDasharray="3 3" />
      <line x1={18} y1={76} x2={102} y2={76} stroke={accent} strokeOpacity={0.4} strokeDasharray="3 3" />

      {/* Head */}
      <ellipse cx={cx} cy={22} rx={10} ry={12} fill={fill} />

      {/* Arms */}
      <rect
        x={sL - shape.armW - 1}
        y={43}
        width={shape.armW}
        height={44}
        rx={shape.armW / 2}
        fill={fill}
        opacity={0.88}
      />
      <rect
        x={sR + 1}
        y={43}
        width={shape.armW}
        height={44}
        rx={shape.armW / 2}
        fill={fill}
        opacity={0.88}
      />

      {/* Torso */}
      <path d={torsoPath} fill={fill} />

      {/* Legs */}
      <rect
        x={cx - shape.hipW + 3}
        y={94}
        width={shape.legW}
        height={52}
        rx={shape.legW / 2}
        fill={fill}
      />
      <rect
        x={cx + shape.hipW - shape.legW - 3}
        y={94}
        width={shape.legW}
        height={52}
        rx={shape.legW / 2}
        fill={fill}
      />

      {/* Active waist / posture highlight */}
      <line x1={wL} y1={76} x2={wR} y2={76} stroke={accent} strokeWidth={2.5} />
    </svg>
  );
}
