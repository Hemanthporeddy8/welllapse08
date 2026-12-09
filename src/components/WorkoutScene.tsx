"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useGLTF } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import type { Group, Object3D } from "three";
import { PLATE_SIZES, type PlateCounts } from "@/lib/workout-data";

export const MODEL_STYLES = [
  { id: "michelle", label: "01 · Michelle (Human)", desc: "Real rigged 3D female athlete", url: "/models/Michelle.glb" },
  { id: "soldier", label: "02 · Tactical Trainer", desc: "Real rigged 3D male trainer", url: "/models/Soldier.glb" },
  { id: "xbot", label: "03 · Pro Biomechanics", desc: "Real rigged 3D athletic rig", url: "/models/Xbot.glb" },
] as const;

export type ModelStyleId = (typeof MODEL_STYLES)[number]["id"];

const PLATE_COLORS: Record<number, string> = {
  20: "#1f5fa8",
  15: "#d69e2e",
  10: "#2c7a5b",
  5: "#c53030",
  2.5: "#2d3748",
  1.25: "#718096",
};

function Barbell({ barKg, plates }: { barKg: number; plates?: PlateCounts }) {
  if (barKg <= 0 && !plates) return null;

  const sidePlates: { size: number; radius: number; thick: number; color: string }[] = [];
  if (plates) {
    for (const size of PLATE_SIZES) {
      const count = plates[size] || 0;
      const perSide = Math.ceil(count / 2);
      for (let i = 0; i < perSide; i++) {
        sidePlates.push({
          size,
          radius: size >= 20 ? 0.22 : size >= 15 ? 0.19 : size >= 10 ? 0.16 : size >= 5 ? 0.125 : 0.095,
          thick: size >= 15 ? 0.032 : 0.024,
          color: PLATE_COLORS[size] ?? "#4a5568",
        });
      }
    }
  }

  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 1.85, 14]} />
        <meshStandardMaterial color="#cfd6df" metalness={0.85} roughness={0.22} />
      </mesh>
      {[-1, 1].map((side) => {
        let offset = 0.62;
        return (
          <group key={side}>
            <mesh position={[side * 0.59, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 0.04, 12]} />
              <meshStandardMaterial color="#8c96a3" metalness={0.8} roughness={0.3} />
            </mesh>
            {sidePlates.map((p, idx) => {
              const x = side * (offset + p.thick / 2);
              offset += p.thick + 0.006;
              return (
                <mesh key={idx} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[p.radius, p.radius, p.thick, 20]} />
                  <meshStandardMaterial color={p.color} roughness={0.55} metalness={0.18} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

const BONE_NAMES = [
  "mixamorigHips",
  "mixamorigSpine",
  "mixamorigSpine1",
  "mixamorigSpine2",
  "mixamorigNeck",
  "mixamorigHead",
  "mixamorigLeftArm",
  "mixamorigLeftForeArm",
  "mixamorigRightArm",
  "mixamorigRightForeArm",
  "mixamorigLeftUpLeg",
  "mixamorigLeftLeg",
  "mixamorigRightUpLeg",
  "mixamorigRightLeg",
] as const;

type BoneKey = (typeof BONE_NAMES)[number];

function RiggedAthlete({
  url,
  kind,
  paused,
  barKg,
  plates,
  speedMul = 1,
  pauseBottom = false,
  weighted = true,
}: {
  url: string;
  kind: string;
  paused: boolean;
  barKg: number;
  plates?: PlateCounts;
  speedMul?: number;
  pauseBottom?: boolean;
  weighted?: boolean;
}) {
  const gltf = useGLTF(url);
  const rootRef = useRef<Group>(null);
  const barRef = useRef<Group>(null);
  const bonesRef = useRef<Partial<Record<BoneKey, Object3D>>>({});
  const restRef = useRef<Partial<Record<BoneKey, [number, number, number]>>>({});
  const timeRef = useRef(0);

  // Normalize scale so any GLB character stands ~1.72m tall at y=0
  const { modelScale, yOffset } = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene);
    const size = new Vector3();
    box.getSize(size);
    const height = Math.max(0.01, size.y);
    const scale = 1.72 / height;
    const minY = -box.min.y * scale;
    return { modelScale: scale, yOffset: minY };
  }, [gltf.scene]);

  useEffect(() => {
    const boneMap: Partial<Record<BoneKey, Object3D>> = {};
    const restMap: Partial<Record<BoneKey, [number, number, number]>> = {};
    for (const name of BONE_NAMES) {
      const b = gltf.scene.getObjectByName(name);
      if (b) {
        boneMap[name] = b;
        restMap[name] = [b.rotation.x, b.rotation.y, b.rotation.z];
      }
    }
    bonesRef.current = boneMap;
    restRef.current = restMap;

    gltf.scene.traverse((obj) => {
      const mesh = obj as { isMesh?: boolean; castShadow?: boolean; receiveShadow?: boolean };
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
  }, [gltf.scene]);

  useFrame((_, delta) => {
    if (!paused) {
      timeRef.current += Math.min(delta, 0.08) * speedMul;
    }
    const t = timeRef.current;
    const shapeRep = (raw: number) =>
      pauseBottom ? Math.min(1, Math.max(0, (raw - 0.1) / 0.72)) : raw;

    const setDelta = (name: BoneKey, dx = 0, dy = 0, dz = 0) => {
      const b = bonesRef.current[name];
      const r = restRef.current[name];
      if (!b || !r) return;
      b.rotation.x = r[0] + dx;
      b.rotation.y = r[1] + dy;
      b.rotation.z = r[2] + dz;
    };

    // Reset all tracked bones to rest before applying exercise deltas
    for (const name of BONE_NAMES) setDelta(name, 0, 0, 0);

    let rootY = yOffset;
    let rootZ = 0;
    let rootRotX = 0;
    let rootRotY = 0.48;
    let barPos: [number, number, number] = [0, 1.4, 0];

    if (kind === "squat" || kind === "goblet-squat") {
      const rep = shapeRep((1 - Math.cos(t * 2.1)) * 0.5);
      rootY = yOffset - 0.36 * rep;
      setDelta("mixamorigSpine", 0.32 * rep, 0, 0);
      setDelta("mixamorigNeck", -0.2 * rep, 0, 0);
      setDelta("mixamorigLeftUpLeg", -1.15 * rep, 0, 0.12);
      setDelta("mixamorigRightUpLeg", -1.15 * rep, 0, -0.12);
      setDelta("mixamorigLeftLeg", 1.25 * rep, 0, 0);
      setDelta("mixamorigRightLeg", 1.25 * rep, 0, 0);
      setDelta("mixamorigLeftArm", -0.4, 0, 0.9);
      setDelta("mixamorigRightArm", -0.4, 0, -0.9);
      setDelta("mixamorigLeftForeArm", 0, 0, 1.3);
      setDelta("mixamorigRightForeArm", 0, 0, -1.3);
      barPos = [0, 1.42 - 0.36 * rep, -0.06 + 0.14 * rep];
    } else if (kind === "deadlift") {
      const rep = shapeRep((1 - Math.cos(t * 1.9)) * 0.5);
      rootY = yOffset - 0.22 * rep;
      setDelta("mixamorigSpine", 0.72 * rep, 0, 0);
      setDelta("mixamorigSpine1", 0.25 * rep, 0, 0);
      setDelta("mixamorigNeck", -0.35 * rep, 0, 0);
      setDelta("mixamorigLeftUpLeg", -0.72 * rep, 0, 0.05);
      setDelta("mixamorigRightUpLeg", -0.72 * rep, 0, -0.05);
      setDelta("mixamorigLeftLeg", 0.68 * rep, 0, 0);
      setDelta("mixamorigRightLeg", 0.68 * rep, 0, 0);
      setDelta("mixamorigLeftArm", -0.35 * rep, 0, 0.15);
      setDelta("mixamorigRightArm", -0.35 * rep, 0, -0.15);
      barPos = [0, 0.78 - 0.48 * rep, 0.25 + 0.08 * rep];
    } else if (kind === "bench-press") {
      const rep = shapeRep((1 - Math.cos(t * 2.2)) * 0.5);
      rootY = yOffset + 0.38;
      rootRotX = -Math.PI / 2;
      rootRotY = 0.55;
      setDelta("mixamorigLeftUpLeg", 0.9, 0, 0);
      setDelta("mixamorigRightUpLeg", 0.9, 0, 0);
      setDelta("mixamorigLeftLeg", -1.65, 0, 0);
      setDelta("mixamorigRightLeg", -1.65, 0, 0);
      setDelta("mixamorigLeftArm", -1.45 + 0.55 * rep, 0, 0.3);
      setDelta("mixamorigRightArm", -1.45 + 0.55 * rep, 0, -0.3);
      setDelta("mixamorigLeftForeArm", 0, 0, 1.15 * rep);
      setDelta("mixamorigRightForeArm", 0, 0, -1.15 * rep);
      barPos = [0, 0.92 - 0.24 * rep, 0.25];
    } else if (kind === "row") {
      const rep = shapeRep((1 - Math.cos(t * 2.5)) * 0.5);
      rootY = yOffset - 0.12;
      setDelta("mixamorigSpine", 0.65, 0, 0);
      setDelta("mixamorigNeck", -0.3, 0, 0);
      setDelta("mixamorigLeftUpLeg", -0.38, 0, 0);
      setDelta("mixamorigRightUpLeg", -0.38, 0, 0);
      setDelta("mixamorigLeftLeg", 0.36, 0, 0);
      setDelta("mixamorigRightLeg", 0.36, 0, 0);
      setDelta("mixamorigLeftArm", -0.65 + 0.55 * rep, 0, 0.15);
      setDelta("mixamorigRightArm", -0.65 + 0.55 * rep, 0, -0.15);
      setDelta("mixamorigLeftForeArm", 0, 0, 1.15 * rep);
      setDelta("mixamorigRightForeArm", 0, 0, -1.15 * rep);
      barPos = [0, 0.72 + 0.24 * rep, 0.34];
    } else if (kind === "overhead-press") {
      const rep = shapeRep((1 - Math.cos(t * 2.1)) * 0.5);
      setDelta("mixamorigLeftArm", -0.25 - 2.3 * rep, 0, 0.25);
      setDelta("mixamorigRightArm", -0.25 - 2.3 * rep, 0, -0.25);
      setDelta("mixamorigLeftForeArm", 0, 0, 1.25 * (1 - rep));
      setDelta("mixamorigRightForeArm", 0, 0, -1.25 * (1 - rep));
      barPos = [0, 1.44 + 0.42 * rep, 0.22 - 0.14 * rep];
    } else if (kind === "curl") {
      const rep = shapeRep((1 - Math.cos(t * 2.4)) * 0.5);
      setDelta("mixamorigLeftForeArm", 0, 0, 1.65 * rep);
      setDelta("mixamorigRightForeArm", 0, 0, -1.65 * rep);
      barPos = [0, 0.92 + 0.34 * rep, 0.26];
    } else if (kind === "lunge") {
      const rep = shapeRep((1 - Math.cos(t * 2.0)) * 0.5);
      rootY = yOffset - 0.28 * rep;
      setDelta("mixamorigLeftUpLeg", -1.05 * rep, 0, 0);
      setDelta("mixamorigLeftLeg", 1.1 * rep, 0, 0);
      setDelta("mixamorigRightUpLeg", 0.65 * rep, 0, 0);
      setDelta("mixamorigRightLeg", 1.05 * rep, 0, 0);
    } else if (kind === "plank" || kind === "push-up") {
      const isPush = kind === "push-up";
      const rep = isPush ? shapeRep((1 - Math.cos(t * 2.3)) * 0.5) : 0;
      const breath = Math.sin(t * 2.0) * 0.01;
      rootY = yOffset + 0.36 - 0.14 * rep + breath;
      rootZ = 0.72;
      rootRotX = -Math.PI / 2;
      rootRotY = 0.65;
      setDelta("mixamorigNeck", -0.35, 0, 0);
      setDelta("mixamorigLeftArm", -1.35 + 0.4 * rep, 0, 0.12);
      setDelta("mixamorigRightArm", -1.35 + 0.4 * rep, 0, -0.12);
      if (!isPush) {
        setDelta("mixamorigLeftForeArm", 0, 0, 1.35);
        setDelta("mixamorigRightForeArm", 0, 0, -1.35);
      } else {
        setDelta("mixamorigLeftForeArm", 0, 0, 1.1 * rep);
        setDelta("mixamorigRightForeArm", 0, 0, -1.1 * rep);
      }
    } else if (kind === "jumping-jacks") {
      const p = (1 - Math.cos(t * 6.0)) * 0.5;
      rootY = yOffset + Math.abs(Math.sin(t * 3.0)) * 0.12;
      setDelta("mixamorigLeftArm", 0, 0, -2.4 * p);
      setDelta("mixamorigRightArm", 0, 0, 2.4 * p);
      setDelta("mixamorigLeftUpLeg", 0, 0, 0.35 * p);
      setDelta("mixamorigRightUpLeg", 0, 0, -0.35 * p);
    } else if (kind === "high-knees") {
      const p = Math.sin(t * 7.0);
      rootY = yOffset + Math.abs(p) * 0.06;
      setDelta("mixamorigLeftUpLeg", p > 0 ? -1.2 * p : 0.2 * -p, 0, 0);
      setDelta("mixamorigLeftLeg", p > 0 ? 1.2 * p : 0.3, 0, 0);
      setDelta("mixamorigRightUpLeg", p < 0 ? 1.2 * p : 0.2 * p, 0, 0);
      setDelta("mixamorigRightLeg", p < 0 ? -1.2 * p : 0.3, 0, 0);
    } else if (kind === "jump-rope") {
      rootY = yOffset + Math.abs(Math.sin(t * 6.2)) * 0.1;
      setDelta("mixamorigLeftArm", 0, 0, 0.25);
      setDelta("mixamorigRightArm", 0, 0, -0.25);
    } else if (kind === "squat-jumps") {
      const rep = (1 - Math.cos(t * 3.0)) * 0.5;
      rootY = yOffset - 0.28 * rep + Math.max(0, Math.sin(t * 3.0)) * 0.18;
      setDelta("mixamorigLeftUpLeg", -1.0 * rep, 0, 0);
      setDelta("mixamorigRightUpLeg", -1.0 * rep, 0, 0);
      setDelta("mixamorigLeftLeg", 1.1 * rep, 0, 0);
      setDelta("mixamorigRightLeg", 1.1 * rep, 0, 0);
    }

    if (rootRef.current) {
      rootRef.current.position.y = rootY;
      rootRef.current.position.z = rootZ;
      rootRef.current.rotation.x = rootRotX;
      rootRef.current.rotation.y = rootRotY;
    }
    if (barRef.current) {
      barRef.current.position.set(barPos[0], barPos[1], barPos[2]);
      barRef.current.rotation.y = rootRotY;
    }
  });

  const showBarbell =
    weighted &&
    (kind === "squat" ||
      kind === "deadlift" ||
      kind === "bench-press" ||
      kind === "row" ||
      kind === "overhead-press" ||
      kind === "curl");

  return (
    <group>
      {kind === "bench-press" && (
        <group position={[0, 0, 0]} rotation={[0, 0.55, 0]}>
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[0.32, 0.08, 1.15]} />
            <meshStandardMaterial color="#1f2329" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.18, -0.4]}>
            <boxGeometry args={[0.08, 0.36, 0.08]} />
            <meshStandardMaterial color="#3c424d" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.18, 0.4]}>
            <boxGeometry args={[0.08, 0.36, 0.08]} />
            <meshStandardMaterial color="#3c424d" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      )}

      {showBarbell && (
        <group ref={barRef}>
          <Barbell barKg={barKg} plates={plates} />
        </group>
      )}

      <group ref={rootRef} scale={[modelScale, modelScale, modelScale]}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  );
}

type BoundaryProps = { children: ReactNode; fallback: ReactNode };
type BoundaryState = { hasError: boolean };

class WorkoutErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };
  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

let cachedWebGL: boolean | null = null;
function subscribeNoop() {
  return () => {};
}
function getWebGLSnapshot(): boolean {
  if (cachedWebGL !== null) return cachedWebGL;
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    cachedWebGL = Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    cachedWebGL = false;
  }
  return cachedWebGL;
}
function getServerSnapshot(): boolean {
  return false;
}

export default function WorkoutScene({
  kind,
  paused = false,
  barKg = 10,
  plates,
  speedMul = 1,
  pauseBottom = false,
  weighted = true,
  modelStyle = "michelle",
}: {
  kind: string;
  paused?: boolean;
  barKg?: number;
  plates?: PlateCounts;
  speedMul?: number;
  pauseBottom?: boolean;
  weighted?: boolean;
  modelStyle?: string;
}) {
  const canWebGL = useSyncExternalStore(subscribeNoop, getWebGLSnapshot, getServerSnapshot);
  const [lost, setLost] = useState(false);

  const selectedModel = MODEL_STYLES.find((m) => m.id === modelStyle) ?? MODEL_STYLES[0];

  const fallback = (
    <div className="flex h-full w-full items-center justify-center bg-[#14161b] font-mono text-xs text-paper/60 uppercase">
      Loading 3D Trainer ({kind})…
    </div>
  );

  if (!canWebGL || lost) return fallback;

  return (
    <WorkoutErrorBoundary fallback={fallback}>
      <Canvas
        dpr={[1, 1.25]}
        camera={{ position: [0.9, 1.6, 3.6], fov: 40 }}
        gl={{ antialias: true, powerPreference: "default" }}
        style={{ width: "100%", height: "100%" }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            "webglcontextlost",
            (e) => {
              e.preventDefault();
              setLost(true);
            },
            { once: true },
          );
        }}
      >
        <color attach="background" args={["#13161c"]} />
        <fog attach="fog" args={["#13161c", 6, 18]} />

        <ambientLight intensity={0.75} color="#c8d6ee" />
        <directionalLight position={[4, 7, 4]} intensity={1.45} color="#ffffff" />
        <directionalLight position={[-4, 3, -3]} intensity={0.65} color="#ff8c42" />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[18, 18]} />
          <meshStandardMaterial color="#181b22" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.005, 0]}>
          <boxGeometry args={[2.6, 0.02, 2.0]} />
          <meshStandardMaterial color="#6e5239" roughness={0.85} />
        </mesh>

        <Suspense fallback={null}>
          <RiggedAthlete
            key={selectedModel.url}
            url={selectedModel.url}
            kind={kind}
            paused={paused}
            barKg={barKg}
            plates={plates}
            speedMul={speedMul}
            pauseBottom={pauseBottom}
            weighted={weighted}
          />
        </Suspense>

        <ContactShadows
          frames={1}
          resolution={256}
          position={[0, 0.018, 0]}
          opacity={0.55}
          scale={6}
          blur={2.0}
          far={3}
        />

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={0.7}
          maxPolarAngle={1.48}
          target={[0, 0.85, 0]}
        />
      </Canvas>
    </WorkoutErrorBoundary>
  );
}
