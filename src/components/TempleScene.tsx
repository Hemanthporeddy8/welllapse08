"use client";

import { Component, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import type { Group, Points } from "three";
import { TEMPLE_POSES } from "@/lib/temple-data";
import type { PoseId } from "@/lib/temple-data";

export type PoseName = PoseId;

const JOINTS = [
  "torso",
  "head",
  "armL",
  "armR",
  "foreL",
  "foreR",
  "thighL",
  "thighR",
  "shinL",
  "shinR",
] as const;
type Joint = (typeof JOINTS)[number];

type Pose = {
  rootPos: [number, number, number];
  rootRot: [number, number, number];
  rot: Record<Joint, [number, number, number]>;
};

const P: Record<PoseId, Pose> = {
  lotus: {
    rootPos: [0, -0.78, 0.05],
    rootRot: [0, 0, 0],
    rot: {
      torso: [0.06, 0, 0],
      head: [-0.08, 0, 0],
      armL: [-0.25, 0, 0.36],
      armR: [-0.25, 0, -0.36],
      foreL: [-0.95, 0, -0.22],
      foreR: [-0.95, 0, 0.22],
      thighL: [-1.48, 0, 0.56],
      thighR: [-1.48, 0, -0.56],
      shinL: [1.95, 0, 0.72],
      shinR: [1.95, 0, -0.72],
    },
  },
  easy: {
    rootPos: [0, -0.78, 0.05],
    rootRot: [0, 0, 0],
    rot: {
      torso: [0.04, 0, 0],
      head: [-0.05, 0, 0],
      armL: [-0.22, 0, 0.3],
      armR: [-0.22, 0, -0.3],
      foreL: [-0.8, 0, -0.15],
      foreR: [-0.8, 0, 0.15],
      thighL: [-1.42, 0, 0.62],
      thighR: [-1.42, 0, -0.62],
      shinL: [1.78, 0, 0.58],
      shinR: [1.78, 0, -0.58],
    },
  },
  thunderbolt: {
    rootPos: [0, -0.56, 0],
    rootRot: [0, 0.25, 0],
    rot: {
      torso: [0.02, 0, 0],
      head: [0.02, 0, 0],
      armL: [-0.32, 0, 0.15],
      armR: [-0.32, 0, -0.15],
      foreL: [-0.55, 0, 0],
      foreR: [-0.55, 0, 0],
      thighL: [-0.25, 0, 0.08],
      thighR: [-0.25, 0, -0.08],
      shinL: [2.65, 0, 0],
      shinR: [2.65, 0, 0],
    },
  },
  "forward-fold": {
    rootPos: [0, -0.78, -0.15],
    rootRot: [0, 0.52, 0],
    rot: {
      torso: [1.18, 0, 0],
      head: [0.35, 0, 0],
      armL: [-0.35, 0, 0.06],
      armR: [-0.35, 0, -0.06],
      foreL: [-0.15, 0, 0],
      foreR: [-0.15, 0, 0],
      thighL: [-1.54, 0, 0.04],
      thighR: [-1.54, 0, -0.04],
      shinL: [0.05, 0, 0],
      shinR: [0.05, 0, 0],
    },
  },
  mountain: {
    rootPos: [0, 0, 0],
    rootRot: [0, 0, 0],
    rot: {
      torso: [0, 0, 0],
      head: [0, 0, 0],
      armL: [0, 0, 0.14],
      armR: [0, 0, -0.14],
      foreL: [0, 0, 0.05],
      foreR: [0, 0, -0.05],
      thighL: [0, 0, 0.03],
      thighR: [0, 0, -0.03],
      shinL: [0, 0, 0],
      shinR: [0, 0, 0],
    },
  },
  tree: {
    rootPos: [0, 0.02, 0],
    rootRot: [0, 0, 0],
    rot: {
      torso: [0, 0, 0],
      head: [0.04, 0, 0],
      armL: [0, 0, 2.74],
      armR: [0, 0, -2.74],
      foreL: [0, 0, 0.34],
      foreR: [0, 0, -0.34],
      thighL: [0, 0, 0.03],
      thighR: [-0.25, 0, -1.85],
      shinL: [0, 0, 0],
      shinR: [1.65, 0, 1.15],
    },
  },
  "warrior-1": {
    rootPos: [0, -0.2, 0],
    rootRot: [0, -0.42, 0],
    rot: {
      torso: [-0.08, 0, 0],
      head: [-0.14, 0, 0],
      armL: [-0.15, 0, 2.94],
      armR: [-0.15, 0, -2.94],
      foreL: [0, 0, 0.1],
      foreR: [0, 0, -0.1],
      thighL: [-0.95, 0, 0.06],
      thighR: [0.68, 0, -0.06],
      shinL: [0.95, 0, 0],
      shinR: [0.08, 0, 0],
    },
  },
  "warrior-2": {
    rootPos: [0, -0.24, 0],
    rootRot: [0, 0, 0],
    rot: {
      torso: [0, 0.16, 0],
      head: [0, 0.42, 0],
      armL: [0, 0, 1.54],
      armR: [0, 0, -1.54],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [-0.65, 0, 0.56],
      thighR: [0.22, 0, -0.52],
      shinL: [0.88, 0, -0.22],
      shinR: [0.1, 0, 0],
    },
  },
  triangle: {
    rootPos: [0, -0.1, 0],
    rootRot: [0, 0, 0],
    rot: {
      torso: [0, 0, 0.96],
      head: [-0.15, -0.45, -0.35],
      armL: [0, 0, 0.35],
      armR: [0, 0, -2.2],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [0, 0, 0.42],
      thighR: [0, 0, -0.42],
      shinL: [0, 0, 0],
      shinR: [0, 0, 0],
    },
  },
  chair: {
    rootPos: [0, -0.28, 0],
    rootRot: [0, 0.45, 0],
    rot: {
      torso: [0.36, 0, 0],
      head: [-0.22, 0, 0],
      armL: [-2.4, 0, 0.14],
      armR: [-2.4, 0, -0.14],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [-1.05, 0, 0.05],
      thighR: [-1.05, 0, -0.05],
      shinL: [1.02, 0, 0],
      shinR: [1.02, 0, 0],
    },
  },
  "downward-dog": {
    rootPos: [0, -0.18, 0.05],
    rootRot: [0, 1.35, 0],
    rot: {
      torso: [2.25, 0, 0],
      head: [-0.1, 0, 0],
      armL: [0.05, 0, 3.04],
      armR: [0.05, 0, -3.04],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [-0.58, 0, 0.06],
      thighR: [-0.58, 0, -0.06],
      shinL: [0.04, 0, 0],
      shinR: [0.04, 0, 0],
    },
  },
  cobra: {
    rootPos: [0, -0.8, 0.12],
    rootRot: [1.42, 0.55, 0],
    rot: {
      torso: [-0.72, 0, 0],
      head: [-0.36, 0, 0],
      armL: [0.48, 0, 0.22],
      armR: [0.48, 0, -0.22],
      foreL: [0.22, 0, 0],
      foreR: [0.22, 0, 0],
      thighL: [0.05, 0, 0.05],
      thighR: [0.05, 0, -0.05],
      shinL: [0.04, 0, 0],
      shinR: [0.04, 0, 0],
    },
  },
  bridge: {
    rootPos: [0, -0.58, 0],
    rootRot: [-1.25, 0.65, 0],
    rot: {
      torso: [-0.28, 0, 0],
      head: [0.24, 0, 0],
      armL: [0.24, 0, 0.16],
      armR: [0.24, 0, -0.16],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [0.95, 0, 0.08],
      thighR: [0.95, 0, -0.08],
      shinL: [-1.95, 0, 0],
      shinR: [-1.95, 0, 0],
    },
  },
  plank: {
    rootPos: [0, -0.52, 0.1],
    rootRot: [1.44, 0.85, 0],
    rot: {
      torso: [0, 0, 0],
      head: [-0.38, 0, 0],
      armL: [-1.42, 0, 0.1],
      armR: [-1.42, 0, -0.1],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [0, 0, 0.04],
      thighR: [0, 0, -0.04],
      shinL: [0, 0, 0],
      shinR: [0, 0, 0],
    },
  },
  boat: {
    rootPos: [0, -0.82, 0],
    rootRot: [0, 0.65, 0],
    rot: {
      torso: [-0.54, 0, 0],
      head: [0.28, 0, 0],
      armL: [-1.02, 0, 0.1],
      armR: [-1.02, 0, -0.1],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [-2.18, 0, 0.05],
      thighR: [-2.18, 0, -0.05],
      shinL: [0.1, 0, 0],
      shinR: [0.1, 0, 0],
    },
  },
  child: {
    rootPos: [0, -0.68, -0.08],
    rootRot: [0, 0.45, 0],
    rot: {
      torso: [1.45, 0, 0],
      head: [0.42, 0, 0],
      armL: [-0.04, 0, 2.95],
      armR: [-0.04, 0, -2.95],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [-1.35, 0, 0.18],
      thighR: [-1.35, 0, -0.18],
      shinL: [2.45, 0, 0],
      shinR: [2.45, 0, 0],
    },
  },
  savasana: {
    rootPos: [0, -0.86, 0.18],
    rootRot: [-Math.PI / 2, 0, 0.35],
    rot: {
      torso: [0, 0, 0],
      head: [0, 0, 0],
      armL: [0, 0, 0.34],
      armR: [0, 0, -0.34],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [0, 0, 0.14],
      thighR: [0, 0, -0.14],
      shinL: [0, 0, 0],
      shinR: [0, 0, 0],
    },
  },
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Figure({ pose }: { pose: PoseId }) {
  const root = useRef<Group>(null);
  const joints = useRef<Record<Joint, Group | null>>({
    torso: null,
    head: null,
    armL: null,
    armR: null,
    foreL: null,
    foreR: null,
    thighL: null,
    thighR: null,
    shinL: null,
    shinR: null,
  });

  const skin = "#cf9f78";
  const cloth = "#8b2f21";
  const sash = "#d5a24a";

  useFrame((state, delta) => {
    const target = P[pose];
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 3.8);
    if (root.current) {
      root.current.position.x += (target.rootPos[0] - root.current.position.x) * k;
      root.current.position.y += (target.rootPos[1] - root.current.position.y) * k;
      root.current.position.z += (target.rootPos[2] - root.current.position.z) * k;
      root.current.rotation.x += (target.rootRot[0] - root.current.rotation.x) * k;
      root.current.rotation.y += (target.rootRot[1] - root.current.rotation.y) * k;
      root.current.rotation.z += (target.rootRot[2] - root.current.rotation.z) * k;
    }
    JOINTS.forEach((j) => {
      const el = joints.current[j];
      if (!el) return;
      const t = target.rot[j];
      el.rotation.x += (t[0] - el.rotation.x) * k;
      el.rotation.y += (t[1] - el.rotation.y) * k;
      el.rotation.z += (t[2] - el.rotation.z) * k;
    });
    const breath = 1 + Math.sin(state.clock.elapsedTime * 1.15) * 0.02;
    if (joints.current.torso) joints.current.torso.scale.set(breath, 1, breath);
  });

  const cap = (r: number, len: number) => [r, len, 4, 10] as [number, number, number, number];

  return (
    <group ref={root} position={[0, -0.78, 0.05]}>
      {/* pelvis anchor: standing foot sole sits cleanly on y = 0.02 */}
      <group position={[0, 0.98, 0]}>
        <mesh position={[0, -0.08, 0]}>
          <capsuleGeometry args={cap(0.135, 0.08)} />
          <meshStandardMaterial color={sash} roughness={0.8} />
        </mesh>

        {/* spine + chest + head + arms */}
        <group ref={(el) => { joints.current.torso = el; }}>
          <mesh position={[0, 0.1, 0]}>
            <capsuleGeometry args={cap(0.128, 0.34)} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <capsuleGeometry args={cap(0.145, 0.2)} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>

          <group ref={(el) => { joints.current.head = el; }} position={[0, 0.67, 0]}>
            <mesh>
              <sphereGeometry args={[0.135, 20, 16]} />
              <meshStandardMaterial color={skin} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.11, -0.03]}>
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color="#251d1a" roughness={0.9} />
            </mesh>
          </group>

          <group ref={(el) => { joints.current.armL = el; }} position={[0.2, 0.5, 0]}>
            <mesh position={[0, -0.17, 0]}>
              <capsuleGeometry args={cap(0.052, 0.24)} />
              <meshStandardMaterial color={skin} roughness={0.75} />
            </mesh>
            <group ref={(el) => { joints.current.foreL = el; }} position={[0, -0.33, 0]}>
              <mesh position={[0, -0.16, 0]}>
                <capsuleGeometry args={cap(0.045, 0.24)} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.32, 0]}>
                <sphereGeometry args={[0.056, 12, 10]} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
            </group>
          </group>

          <group ref={(el) => { joints.current.armR = el; }} position={[-0.2, 0.5, 0]}>
            <mesh position={[0, -0.17, 0]}>
              <capsuleGeometry args={cap(0.052, 0.24)} />
              <meshStandardMaterial color={skin} roughness={0.75} />
            </mesh>
            <group ref={(el) => { joints.current.foreR = el; }} position={[0, -0.33, 0]}>
              <mesh position={[0, -0.16, 0]}>
                <capsuleGeometry args={cap(0.045, 0.24)} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.32, 0]}>
                <sphereGeometry args={[0.056, 12, 10]} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
            </group>
          </group>
        </group>

        {/* hips + legs as siblings of torso */}
        <group ref={(el) => { joints.current.thighL = el; }} position={[0.1, -0.16, 0]}>
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={cap(0.072, 0.3)} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>
          <group ref={(el) => { joints.current.shinL = el; }} position={[0, -0.4, 0]}>
            <mesh position={[0, -0.19, 0]}>
              <capsuleGeometry args={cap(0.058, 0.3)} />
              <meshStandardMaterial color={skin} roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.39, 0.05]}>
              <boxGeometry args={[0.11, 0.06, 0.22]} />
              <meshStandardMaterial color={skin} roughness={0.8} />
            </mesh>
          </group>
        </group>

        <group ref={(el) => { joints.current.thighR = el; }} position={[-0.1, -0.16, 0]}>
          <mesh position={[0, -0.2, 0]}>
            <capsuleGeometry args={cap(0.072, 0.3)} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>
          <group ref={(el) => { joints.current.shinR = el; }} position={[0, -0.4, 0]}>
            <mesh position={[0, -0.19, 0]}>
              <capsuleGeometry args={cap(0.058, 0.3)} />
              <meshStandardMaterial color={skin} roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.39, 0.05]}>
              <boxGeometry args={[0.11, 0.06, 0.22]} />
              <meshStandardMaterial color={skin} roughness={0.8} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

function IncenseSmoke() {
  const ref = useRef<Points>(null);
  const { positions, speeds, phases } = useMemo(() => {
    const rand = mulberry32(4321);
    const n = 90;
    const p = new Float32Array(n * 3);
    const s = new Float32Array(n);
    const ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (rand() - 0.5) * 0.36;
      p[i * 3 + 1] = rand() * 2.6;
      p[i * 3 + 2] = 0.95 + (rand() - 0.5) * 0.25;
      s[i] = 0.14 + rand() * 0.22;
      ph[i] = rand() * Math.PI * 2;
    }
    return { positions: p, speeds: s, phases: ph };
  }, []);

  useFrame((state, delta) => {
    const pts = ref.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute("position") as unknown as
      | { array: Float32Array; needsUpdate: boolean }
      | undefined;
    if (!attr) return;
    const arr = attr.array;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    for (let i = 0; i < speeds.length; i++) {
      arr[i * 3 + 1] += speeds[i] * dt;
      arr[i * 3] += Math.sin(arr[i * 3 + 1] * 2.1 + phases[i] + t * 0.5) * dt * 0.12;
      if (arr[i * 3 + 1] > 2.8) {
        arr[i * 3 + 1] = 0.08;
        arr[i * 3] = Math.sin(phases[i]) * 0.15;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.05}
        color="#e6d2ae"
        transparent
        opacity={0.34}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function NightSky() {
  const starPositions = useMemo(() => {
    const rand = mulberry32(9907);
    const n = 180;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = rand() * Math.PI * 0.42;
      const r = 18 + rand() * 4;
      arr[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      arr[i * 3 + 1] = 1.5 + Math.cos(phi) * r * 0.65;
      arr[i * 3 + 2] = -Math.abs(Math.sin(phi) * Math.sin(theta) * r) - 3;
    }
    return arr;
  }, []);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.09} color="#d9e4ff" transparent opacity={0.75} depthWrite={false} />
    </points>
  );
}

function TempleSanctuary() {
  const bellRef = useRef<Group>(null);
  const stone = "#695e52";
  const sandstone = "#847360";
  const darkStone = "#3d362f";
  const timber = "#4e2f20";
  const brass = "#d4a449";

  useFrame((state) => {
    if (bellRef.current) {
      bellRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.1) * 0.04;
    }
  });

  const pillars: [number, number][] = [
    [-2.05, -1.5],
    [2.05, -1.5],
    [-2.05, 1.5],
    [2.05, 1.5],
  ];

  const diyas: [number, number, number][] = [
    [-1.45, 0.06, 1.45],
    [1.45, 0.06, 1.45],
    [-1.45, 0.06, -1.15],
    [1.45, 0.06, -1.15],
    [0, 0.06, 1.05],
  ];

  return (
    <group>
      <NightSky />

      {/* courtyard stone floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]}>
        <circleGeometry args={[22, 48]} />
        <meshStandardMaterial color="#151820" roughness={1} />
      </mesh>

      {/* temple stairs */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, -0.64 + i * 0.19, 2.75 - i * 0.36]}>
          <boxGeometry args={[4.8 - i * 0.32, 0.18, 0.44]} />
          <meshStandardMaterial color={darkStone} roughness={0.94} />
        </mesh>
      ))}

      {/* main mandapa plinth — top aligns cleanly to y = 0 */}
      <mesh position={[0, -0.39, 0]}>
        <boxGeometry args={[5.4, 0.72, 4.3]} />
        <meshStandardMaterial color={stone} roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[5.0, 0.04, 3.9]} />
        <meshStandardMaterial color={sandstone} roughness={0.86} />
      </mesh>

      {/* sacred mandala ring + prayer mat */}
      <mesh position={[0, 0.005, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.18, 36]} />
        <meshStandardMaterial color={brass} metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.012, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.45, 2.35]} />
        <meshStandardMaterial color="#67261c" roughness={0.95} />
      </mesh>

      {/* carved temple pillars */}
      {pillars.map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.42, 0.24, 0.42]} />
            <meshStandardMaterial color={darkStone} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.38, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 2.32, 12]} />
            <meshStandardMaterial color={sandstone} roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.38, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.14, 12]} />
            <meshStandardMaterial color={timber} roughness={0.75} />
          </mesh>
          <mesh position={[0, 2.62, 0]}>
            <boxGeometry args={[0.46, 0.18, 0.46]} />
            <meshStandardMaterial color={darkStone} roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* sanctuary back torana archway + golden moon halo */}
      <group position={[0, 0, -1.68]}>
        <mesh position={[-1.05, 1.25, 0]}>
          <boxGeometry args={[0.24, 2.5, 0.24]} />
          <meshStandardMaterial color={darkStone} roughness={0.9} />
        </mesh>
        <mesh position={[1.05, 1.25, 0]}>
          <boxGeometry args={[0.24, 2.5, 0.24]} />
          <meshStandardMaterial color={darkStone} roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.52, 0]}>
          <boxGeometry args={[2.55, 0.28, 0.3]} />
          <meshStandardMaterial color={timber} roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.35, -0.05]}>
          <torusGeometry args={[0.78, 0.03, 10, 40]} />
          <meshStandardMaterial color={brass} emissive="#cf963c" emissiveIntensity={0.7} />
        </mesh>
      </group>

      {/* beam ring + stepped shikhara roof */}
      <mesh position={[0, 2.82, 0]}>
        <boxGeometry args={[4.75, 0.24, 3.65]} />
        <meshStandardMaterial color={timber} roughness={0.82} />
      </mesh>
      <mesh position={[0, 3.52, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[3.95, 1.2, 4]} />
        <meshStandardMaterial color="#342c26" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.35, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.25, 1.05, 4]} />
        <meshStandardMaterial color="#2a241f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 5.05, 0]}>
        <cylinderGeometry args={[0.06, 0.16, 0.48, 12]} />
        <meshStandardMaterial color={brass} metalness={0.7} roughness={0.35} />
      </mesh>

      {/* oil diyas */}
      {diyas.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh>
            <cylinderGeometry args={[0.09, 0.05, 0.06, 12]} />
            <meshStandardMaterial color={brass} metalness={0.65} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <coneGeometry args={[0.032, 0.09, 8]} />
            <meshStandardMaterial
              color="#ffd68a"
              emissive="#ff9933"
              emissiveIntensity={2.8}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 1.2, 1.4]} color="#ffa64d" intensity={7} distance={7.5} decay={2} />

      {/* hanging sanctuary bell */}
      <group ref={bellRef} position={[0, 2.66, 1.48]}>
        <mesh position={[0, -0.18, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.36, 6]} />
          <meshStandardMaterial color={brass} metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.4, 0]}>
          <coneGeometry args={[0.13, 0.22, 14]} />
          <meshStandardMaterial color={brass} metalness={0.75} roughness={0.32} />
        </mesh>
      </group>

      {/* brass incense burner */}
      <mesh position={[0, 0.05, 0.95]}>
        <cylinderGeometry args={[0.07, 0.04, 0.09, 10]} />
        <meshStandardMaterial color={brass} metalness={0.6} roughness={0.4} />
      </mesh>
      <IncenseSmoke />
    </group>
  );
}

type BoundaryProps = { children: ReactNode; fallback: ReactNode };
type BoundaryState = { hasError: boolean };

class TempleErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

let cachedWebGLSupport: boolean | null = null;

function subscribeNoop() {
  return () => {};
}

function getWebGLSnapshot(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    cachedWebGLSupport = Boolean(gl);
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

function getServerSnapshot(): boolean {
  return false;
}

function TempleSanctuaryFallback({ pose, reason }: { pose: PoseId; reason?: string }) {
  const info = TEMPLE_POSES.find((p) => p.id === pose) ?? TEMPLE_POSES[0];
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#111521] via-[#1b171b] to-[#120e0d] px-6 text-center">
      <svg
        viewBox="0 0 360 220"
        className="h-56 w-full max-w-[360px]"
        role="img"
        aria-label={`${info.label} inside temple sanctuary`}
      >
        <defs>
          <radialGradient id="templeGlow" cx="50%" cy="55%" r="48%">
            <stop offset="0%" stopColor="#ffaa4c" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#ffaa4c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="118" r="95" fill="url(#templeGlow)" />
        {/* temple roof & torana */}
        <polygon points="180,18 90,68 270,68" fill="#3a2f29" stroke="#d4a449" strokeWidth="1.5" />
        <rect x="108" y="68" width="12" height="106" fill="#6b5d4f" />
        <rect x="240" y="68" width="12" height="106" fill="#6b5d4f" />
        <rect x="82" y="174" width="196" height="16" rx="2" fill="#4f453b" />
        {/* halo */}
        <circle cx="180" cy="116" r="36" fill="none" stroke="#d4a449" strokeWidth="1.8" opacity="0.7" />
        {/* calm seated figure silhouette */}
        <circle cx="180" cy="100" r="11" fill="#cf9f78" />
        <path d="M167 115 Q180 112 193 115 L198 148 L162 148 Z" fill="#8b2f21" />
        <ellipse cx="180" cy="154" rx="34" ry="9" fill="#67261c" />
        {/* diyas */}
        <circle cx="132" cy="166" r="4" fill="#ffb347" />
        <circle cx="228" cy="166" r="4" fill="#ffb347" />
      </svg>
      <p className="mt-2 font-mono text-[11px] tracking-[0.18em] text-amber-300/80 uppercase">
        Temple Sanctuary Mode {reason ? `· ${reason}` : ""}
      </p>
      <p className="mt-1 text-lg font-bold text-paper">{info.label}</p>
      <p className="mt-1 max-w-[38ch] text-[13px] text-paper/65">{info.cue}</p>
    </div>
  );
}

/** 3D Temple sanctuary with safe WebGL detection, error boundary, and 2D fallback for APK/WebView. */
export default function TempleScene({ pose }: { pose: PoseId }) {
  const canWebGL = useSyncExternalStore(subscribeNoop, getWebGLSnapshot, getServerSnapshot);
  const [contextLost, setContextLost] = useState(false);

  if (!canWebGL || contextLost) {
    return (
      <TempleSanctuaryFallback
        pose={pose}
        reason={contextLost ? "Graphics paused" : undefined}
      />
    );
  }

  return (
    <TempleErrorBoundary fallback={<TempleSanctuaryFallback pose={pose} reason="2D fallback" />}>
      <Canvas
        dpr={[1, 1.25]}
        camera={{ position: [0, 2.05, 6.2], fov: 40 }}
        gl={{ antialias: true, powerPreference: "default" }}
        style={{ width: "100%", height: "100%" }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            "webglcontextlost",
            (event) => {
              event.preventDefault();
              setContextLost(true);
            },
            { once: true }
          );
        }}
      >
        <color attach="background" args={["#0d1018"]} />
        <fog attach="fog" args={["#0d1018", 10, 28]} />

        <ambientLight intensity={0.62} color="#8ba3cc" />
        <directionalLight position={[5, 8, -6]} intensity={1.1} color="#b7cff2" />
        <directionalLight position={[-4, 3, 6]} intensity={0.45} color="#ffa15c" />
        <spotLight
          position={[0, 5.4, 2.1]}
          angle={0.78}
          penumbra={0.85}
          intensity={18}
          color="#ffd49e"
          distance={14}
        />

        <TempleSanctuary />
        <Figure pose={pose} />
        <ContactShadows
          frames={1}
          resolution={256}
          position={[0, 0.015, 0]}
          opacity={0.5}
          scale={10}
          blur={2.2}
          far={4}
        />

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={0.7}
          maxPolarAngle={1.48}
          minAzimuthAngle={-1.0}
          maxAzimuthAngle={1.0}
          target={[0, 0.65, 0]}
        />
      </Canvas>
    </TempleErrorBoundary>
  );
}
