"use client";

/**
 * Hand-drawn exercise figures. Every limb is an SVG shape whose rotation
 * origin sits on the joint, animated by the keyframes in globals.css.
 */

const EASE = "ease-in-out";
const INK = "#17140f";

type Props = { kind: string; className?: string };

function Arm({ side, animation, delay = 0 }: { side: "l" | "r"; animation?: string; delay?: number }) {
  const x = side === "l" ? 84 : 106;
  const ox = side === "l" ? 89 : 111;
  return (
    <rect
      x={x}
      y={58}
      width={10}
      height={48}
      rx={5}
      fill={INK}
      style={{
        transformBox: "view-box",
        transformOrigin: `${ox}px 62px`,
        animation: animation ? `${animation} 1.15s ${EASE} infinite` : undefined,
        animationDelay: delay ? `${delay}s` : undefined,
      }}
    />
  );
}

function Leg({ side, animation, delay = 0 }: { side: "l" | "r"; animation?: string; delay?: number }) {
  const x = side === "l" ? 87 : 101;
  const ox = side === "l" ? 93 : 107;
  return (
    <rect
      x={x}
      y={110}
      width={12}
      height={66}
      rx={6}
      fill={INK}
      style={{
        transformBox: "view-box",
        transformOrigin: `${ox}px 114px`,
        animation: animation ? `${animation} 1.15s ${EASE} infinite` : undefined,
        animationDelay: delay ? `${delay}s` : undefined,
      }}
    />
  );
}

function Head({ cx = 100, cy = 38 }: { cx?: number; cy?: number }) {
  return <circle cx={cx} cy={cy} r={16} fill={INK} />;
}

function Torso({ animation }: { animation?: string }) {
  return (
    <rect
      x={92}
      y={54}
      width={16}
      height={60}
      rx={8}
      fill={INK}
      style={{
        transformBox: "view-box",
        transformOrigin: "100px 114px",
        animation: animation ? `${animation} 1.15s ${EASE} infinite` : undefined,
      }}
    />
  );
}

function Barbell({ y = 100 }: { y?: number }) {
  return (
    <g>
      <rect x={54} y={y - 3} width={92} height={6} rx={3} fill={INK} />
      <rect x={44} y={y - 16} width={12} height={32} rx={4} fill={INK} />
      <rect x={144} y={y - 16} width={12} height={32} rx={4} fill={INK} />
    </g>
  );
}

function Ground() {
  return <rect x={30} y={182} width={140} height={3} fill={INK} opacity={0.35} />;
}

export default function ExerciseFigure({ kind, className }: Props) {
  const wrap = (children: React.ReactNode, rootStyle?: React.CSSProperties) => (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={kind}>
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "100px 178px",
          ...rootStyle,
        }}
      >
        {children}
      </g>
      <Ground />
    </svg>
  );

  switch (kind) {
    case "jumping-jacks":
      return wrap(
        <>
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 178px",
              animation: `body-bob 1.15s ${EASE} infinite`,
            }}
          >
            <Head />
            <Torso />
            <Arm side="l" animation="arm-up-l" />
            <Arm side="r" animation="arm-up-r" />
            <Leg side="l" animation="leg-out-l" />
            <Leg side="r" animation="leg-out-r" />
          </g>
        </>,
      );

    case "burpee":
      return wrap(
        <>
          <Head />
          <Torso />
          <Arm side="l" animation="arm-up-l" delay={0.1} />
          <Arm side="r" animation="arm-up-r" delay={0.1} />
          <Leg side="l" />
          <Leg side="r" />
        </>,
        { animation: `burpee 2.4s ${EASE} infinite` },
      );

    case "mountain-climbers":
      return (
        <svg viewBox="0 0 200 200" className={className} role="img" aria-label={kind}>
          <g transform="rotate(56 100 178)">
            <Head cy={44} />
            <Torso />
            <Arm side="l" />
            <Arm side="r" />
            <Leg side="l" animation="pedal-l" />
            <Leg side="r" animation="pedal-r" delay={0.57} />
          </g>
          <Ground />
        </svg>
      );

    case "high-knees":
      return wrap(
        <>
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 178px",
              animation: `body-bob 0.7s ${EASE} infinite`,
            }}
          >
            <Head />
            <Torso />
            <Arm side="l" animation="arm-row" />
            <Arm side="r" animation="arm-row" delay={0.35} />
            <Leg side="l" animation="knee-raise" />
            <Leg side="r" animation="knee-raise-b" />
          </g>
        </>,
      );

    case "jump-rope":
      return wrap(
        <>
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 178px",
              animation: `body-bob 0.72s ${EASE} infinite`,
            }}
          >
            <Head />
            <Torso />
            <Arm side="l" animation="arm-swing" />
            <Arm side="r" animation="arm-swing" delay={0.36} />
            <Leg side="l" />
            <Leg side="r" />
          </g>
          <ellipse
            cx={100}
            cy={110}
            rx={62}
            ry={78}
            fill="none"
            stroke={INK}
            strokeWidth={2}
            strokeDasharray="6 8"
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 46px",
              animation: `rope-spin 0.72s linear infinite`,
              opacity: 0.5,
            }}
          />
        </>,
      );

    case "squat-jumps":
      return wrap(
        <>
          <Head />
          <Torso />
          <Arm side="l" animation="arm-up-l" delay={0.5} />
          <Arm side="r" animation="arm-up-r" delay={0.5} />
          <Leg side="l" />
          <Leg side="r" />
        </>,
        { animation: `jump-squat 1.4s ${EASE} infinite` },
      );

    case "squat":
      return wrap(
        <>
          <Head />
          <Torso />
          <Arm side="l" animation="arm-row" />
          <Arm side="r" animation="arm-row" delay={0.57} />
          <Leg side="l" />
          <Leg side="r" />
        </>,
        { animation: `body-drop 1.8s ${EASE} infinite` },
      );

    case "deadlift":
      return wrap(
        <>
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 114px",
              animation: `hinge 2.2s ${EASE} infinite`,
            }}
          >
            <Head />
            <Torso />
            <Arm side="l" />
            <Arm side="r" />
            <Barbell y={104} />
          </g>
          <Leg side="l" />
          <Leg side="r" />
        </>,
      );

    case "bench-press":
      return wrap(
        <>
          <Head />
          <Torso />
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 62px",
              animation: `bar-press 1.7s ${EASE} infinite`,
            }}
          >
            <Arm side="l" />
            <Arm side="r" />
            <Barbell y={40} />
          </g>
          <Leg side="l" animation="leg-out-l" />
          <Leg side="r" animation="leg-out-r" />
        </>,
      );

    case "row":
      return wrap(
        <>
          <g
            style={{
              transformBox: "view-box",
              transformOrigin: "100px 114px",
              animation: `hinge 2s ${EASE} infinite`,
            }}
          >
            <Head />
            <Torso />
            <g
              style={{
                transformBox: "view-box",
                transformOrigin: "100px 62px",
                animation: `bar-pull 2s ${EASE} infinite`,
              }}
            >
              <Arm side="l" />
              <Arm side="r" />
              <Barbell y={96} />
            </g>
          </g>
          <Leg side="l" />
          <Leg side="r" />
        </>,
      );

    case "plank":
      return (
        <svg viewBox="0 0 200 200" className={className} role="img" aria-label={kind}>
          <g
            transform="rotate(58 100 178)"
            style={{
              transformBox: "view-box",
              animation: `plank-shift 2.6s ${EASE} infinite`,
            }}
          >
            <Head cy={44} />
            <Torso />
            <Arm side="l" />
            <Arm side="r" />
            <Leg side="l" />
            <Leg side="r" />
          </g>
          <Ground />
        </svg>
      );

    default:
      return wrap(
        <>
          <Head />
          <Torso />
          <Arm side="l" />
          <Arm side="r" />
          <Leg side="l" />
          <Leg side="r" />
        </>,
      );
  }
}
