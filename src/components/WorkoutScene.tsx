"use client";

import { Component, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { Group } from "three";
import { PLATE_SIZES, type PlateCounts } from "@/lib/workout-data";

export type WorkoutKind =
  | "squat"
  | "deadlift"
  | "bench-press"
  | "row"
  | "plank"
  | "jumping-jacks"
  | "burpee"
  | "mountain-climbers"
  | "high-knees"
  | "jump-rope"
  | "squat-jumps";

export const MODEL_STYLES = [
  { id: "athletic", label: "01 · Realistic Athletic", desc: "Natural skin, compression tee & shoes" },
  { id: "marble", label: "02 · Matte Marble", desc: "Clean anatomy sculpture finish" },
  { id: "carbon", label: "03 · Carbon & Titanium", desc: "Dark carbon body with metallic joints" },
  { id: "hologram", label: "04 · Wireframe Scan", desc: "Teal biomechanics wireframe" },
  { id: "obsidian", label: "05 · Editorial Ink", desc: "Obsidian matte with vermilion rings" },
  { id: "bronze", label: "06 · Cast Bronze", desc: "Warm metallic athletic statue" },
  { id: "tactical", label: "07 · Tactical Trainer", desc: "Olive-slate pro gym gear" },
  { id: "cyber", label: "08 · Neon Cyber", desc: "Midnight suit with emissive blue" },
  { id: "timber", label: "09 · Walnut Mannequin", desc: "Artist wood form with steel joints" },
  { id: "glass", label: "10 · Frosted Glass", desc: "Translucent glass & chrome core" },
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

function Barbell({
  barKg,
  plates,
}: {
  barKg: number;
  plates?: PlateCounts;
}) {
  if (barKg <= 0 && !plates) return null;

  // Build visual plate stack on each side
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
      {/* Chrome bar shaft */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 1.85, 14]} />
        <meshStandardMaterial color="#cfd6df" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Left & Right plate stacks */}
      {[-1, 1].map((side) => {
        let offset = 0.62;
        return (
          <group key={side}>
            {/* Collar */}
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

function AthleteFigure({
  kind,
  paused,
  barKg,
  plates,
  speedMul = 1,
  pauseBottom = false,
  weighted = true,
  modelStyle = "athletic",
}: {
  kind: string;
  paused: boolean;
  barKg: number;
  plates?: PlateCounts;
  speedMul?: number;
  pauseBottom?: boolean;
  weighted?: boolean;
  modelStyle?: string;
}) {
  const rootRef = useRef<Group>(null);
  const pelvisRef = useRef<Group>(null);
  const torsoRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const armLRef = useRef<Group>(null);
  const armRRef = useRef<Group>(null);
  const foreLRef = useRef<Group>(null);
  const foreRRef = useRef<Group>(null);
  const thighLRef = useRef<Group>(null);
  const thighRRef = useRef<Group>(null);
  const shinLRef = useRef<Group>(null);
  const shinRRef = useRef<Group>(null);
  const barRef = useRef<Group>(null);
  const timeRef = useRef(0);

  const palette = {
    athletic: { skin: "#c9936d", hair: "#1a1817", shirt: "#262a31", shorts: "#15171c", accent: "#e03c1f", metal: 0.08, rough: 0.72, wire: false, op: 1, emissive: "#000000" },
    marble: { skin: "#dbd5ca", hair: "#c7c0b3", shirt: "#cfc8bb", shorts: "#bfb7a8", accent: "#8c8375", metal: 0.05, rough: 0.88, wire: false, op: 1, emissive: "#000000" },
    carbon: { skin: "#232730", hair: "#15181e", shirt: "#1a1d24", shorts: "#12141a", accent: "#9aa5b4", metal: 0.75, rough: 0.32, wire: false, op: 1, emissive: "#000000" },
    hologram: { skin: "#2dd4bf", hair: "#5eead4", shirt: "#14b8a6", shorts: "#0d9488", accent: "#99f6e4", metal: 0.2, rough: 0.3, wire: true, op: 0.85, emissive: "#0f766e" },
    obsidian: { skin: "#16171a", hair: "#0d0e10", shirt: "#1c1e22", shorts: "#111215", accent: "#e03c1f", metal: 0.2, rough: 0.65, wire: false, op: 1, emissive: "#000000" },
    bronze: { skin: "#b07d4f", hair: "#8a5f38", shirt: "#9c6d42", shorts: "#7d5531", accent: "#e2b07a", metal: 0.78, rough: 0.28, wire: false, op: 1, emissive: "#000000" },
    tactical: { skin: "#c48d68", hair: "#181615", shirt: "#3b4639", shorts: "#1d221c", accent: "#d97706", metal: 0.1, rough: 0.78, wire: false, op: 1, emissive: "#000000" },
    cyber: { skin: "#182032", hair: "#0f172a", shirt: "#111827", shorts: "#0b1120", accent: "#38bdf8", metal: 0.5, rough: 0.35, wire: false, op: 1, emissive: "#0284c7" },
    timber: { skin: "#b88a5a", hair: "#7c5633", shirt: "#a37648", shorts: "#8a6036", accent: "#374151", metal: 0.12, rough: 0.82, wire: false, op: 1, emissive: "#000000" },
    glass: { skin: "#cbd5e1", hair: "#94a3b8", shirt: "#e2e8f0", shorts: "#94a3b8", accent: "#f8fafc", metal: 0.3, rough: 0.14, wire: false, op: 0.55, emissive: "#1e293b" },
  }[modelStyle] ?? { skin: "#c9936d", hair: "#1a1817", shirt: "#262a31", shorts: "#15171c", accent: "#e03c1f", metal: 0.08, rough: 0.72, wire: false, op: 1, emissive: "#000000" };

  const skin = palette.skin;
  const hair = palette.hair;
  const shirt = palette.shirt;
  const shorts = palette.shorts;
  const accent = palette.accent;
  const bodyBuild = {
    athletic: { w: 1.0, d: 1.0, limb: 1.0, bun: false, visor: false },
    marble: { w: 1.12, d: 1.08, limb: 1.08, bun: false, visor: false },
    carbon: { w: 1.18, d: 1.1, limb: 1.05, bun: false, visor: true },
    hologram: { w: 0.95, d: 0.95, limb: 0.92, bun: false, visor: true },
    obsidian: { w: 0.9, d: 0.9, limb: 0.88, bun: true, visor: false },
    bronze: { w: 1.24, d: 1.15, limb: 1.16, bun: false, visor: false },
    tactical: { w: 1.1, d: 1.05, limb: 1.08, bun: false, visor: false },
    cyber: { w: 0.92, d: 0.92, limb: 0.9, bun: true, visor: true },
    timber: { w: 0.86, d: 0.86, limb: 0.84, bun: false, visor: false },
    glass: { w: 1.04, d: 1.0, limb: 0.96, bun: true, visor: false },
  }[modelStyle] ?? { w: 1.0, d: 1.0, limb: 1.0, bun: false, visor: false };

  useFrame((_, delta) => {
    if (!paused) {
      timeRef.current += Math.min(delta, 0.08) * speedMul;
    }
    const t = timeRef.current;
    const shapeRep = (raw: number) =>
      pauseBottom ? Math.min(1, Math.max(0, (raw - 0.1) / 0.72)) : raw;

    // Default neutral standing
    let rootY = 0;
    let rootRotX = 0;
    let rootRotY = 0.45; // clean 3/4 biomechanics angle
    let torsoX = 0;
    let headX = 0;
    let armLX = 0;
    let armLZ = 0.14;
    let armRX = 0;
    let armRZ = -0.14;
    let foreLX = -0.15;
    let foreRX = -0.15;
    let thighLX = 0;
    let thighLZ = 0.05;
    let thighRX = 0;
    let thighRZ = -0.05;
    let shinLX = 0;
    let shinRX = 0;

    let barPos: [number, number, number] = [0, 1.4, 0];
    let barRotX = 0;

    if (kind === "squat" || kind === "goblet-squat") {
      const rep = shapeRep((1 - Math.cos(t * 2.1)) * 0.5);
      rootY = -0.34 * rep;
      torsoX = 0.42 * rep;
      headX = -0.25 * rep;
      thighLX = -1.25 * rep;
      thighRX = -1.25 * rep;
      thighLZ = 0.14;
      thighRZ = -0.14;
      shinLX = 1.35 * rep;
      shinRX = 1.35 * rep;
      armLX = kind === "goblet-squat" ? -0.95 : -0.35;
      armRX = kind === "goblet-squat" ? -0.95 : -0.35;
      armLZ = kind === "goblet-squat" ? 0.25 : 0.95;
      armRZ = kind === "goblet-squat" ? -0.25 : -0.95;
      foreLX = kind === "goblet-squat" ? -1.45 : -1.75;
      foreRX = kind === "goblet-squat" ? -1.45 : -1.75;
      barPos = [0, 1.46 - 0.34 * rep, -0.08 + 0.18 * rep];
    } else if (kind === "overhead-press") {
      const rep = shapeRep((1 - Math.cos(t * 2.1)) * 0.5);
      armLX = -0.2 - 2.6 * rep;
      armRX = -0.2 - 2.6 * rep;
      foreLX = -1.55 * (1 - rep);
      foreRX = -1.55 * (1 - rep);
      barPos = [0, 1.48 + 0.42 * rep, 0.22 - 0.16 * rep];
    } else if (kind === "push-up") {
      const rep = shapeRep((1 - Math.cos(t * 2.3)) * 0.5);
      rootY = 0.34 - 0.14 * rep;
      rootRotX = 1.46;
      rootRotY = 0.85;
      headX = -0.35;
      armLX = -1.45 + 0.45 * rep;
      armRX = -1.45 + 0.45 * rep;
      foreLX = -1.2 * rep;
      foreRX = -1.2 * rep;
    } else if (kind === "lunge") {
      const rep = shapeRep((1 - Math.cos(t * 2.0)) * 0.5);
      rootY = -0.28 * rep;
      thighLX = -1.1 * rep;
      shinLX = 1.15 * rep;
      thighRX = 0.72 * rep;
      shinRX = 1.1 * rep;
      armLX = -0.25 * rep;
      armRX = -0.25 * rep;
    } else if (kind === "curl") {
      const rep = shapeRep((1 - Math.cos(t * 2.4)) * 0.5);
      armLX = 0.08;
      armRX = 0.08;
      foreLX = -0.15 - 1.75 * rep;
      foreRX = -0.15 - 1.75 * rep;
      barPos = [0, 0.92 + 0.36 * rep, 0.28];
    } else if (kind === "deadlift") {
      const rep = (1 - Math.cos(t * 1.9)) * 0.5; // 0=top, 1=floor
      rootY = -0.22 * rep;
      torsoX = 0.95 * rep;
      headX = -0.42 * rep;
      thighLX = -0.78 * rep;
      thighRX = -0.78 * rep;
      shinLX = 0.72 * rep;
      shinRX = 0.72 * rep;
      armLX = -0.18 - 0.65 * rep;
      armRX = -0.18 - 0.65 * rep;
      foreLX = 0;
      foreRX = 0;
      barPos = [0, 0.78 - 0.52 * rep, 0.24 + 0.08 * rep];
    } else if (kind === "bench-press") {
      const rep = (1 - Math.cos(t * 2.2)) * 0.5; // 0=lockout, 1=chest
      rootY = -0.45;
      rootRotX = -Math.PI / 2;
      rootRotY = 0.55;
      thighLX = 0.9;
      thighRX = 0.9;
      shinLX = -1.7;
      shinRX = -1.7;
      armLX = -1.55 + 0.65 * rep;
      armRX = -1.55 + 0.65 * rep;
      armLZ = 0.35 + 0.25 * rep;
      armRZ = -0.35 - 0.25 * rep;
      foreLX = -1.3 * rep;
      foreRX = -1.3 * rep;
      barPos = [0, 0.92 - 0.26 * rep, 0.28];
      barRotX = 0;
    } else if (kind === "row") {
      const rep = (1 - Math.cos(t * 2.5)) * 0.5;
      rootY = -0.12;
      torsoX = 0.75;
      headX = -0.35;
      thighLX = -0.4;
      thighRX = -0.4;
      shinLX = 0.38;
      shinRX = 0.38;
      armLX = -0.75 + 0.65 * rep;
      armRX = -0.75 + 0.65 * rep;
      foreLX = -1.25 * rep;
      foreRX = -1.25 * rep;
      barPos = [0, 0.75 + 0.24 * rep, 0.36];
    } else if (kind === "plank") {
      const breath = Math.sin(t * 2.0) * 0.015;
      rootY = 0.28 + breath;
      rootRotX = 1.46;
      rootRotY = 0.85;
      headX = -0.35;
      armLX = -1.45;
      armRX = -1.45;
      foreLX = 0;
      foreRX = 0;
    } else if (kind === "jumping-jacks") {
      const p = (1 - Math.cos(t * 6.0)) * 0.5;
      rootY = Math.abs(Math.sin(t * 3.0)) * 0.14;
      armLZ = 0.16 + p * 2.65;
      armRZ = -0.16 - p * 2.65;
      thighLZ = 0.04 + p * 0.42;
      thighRZ = -0.04 - p * 0.42;
      foreLX = -0.1;
      foreRX = -0.1;
    } else if (kind === "burpee") {
      const cyc = (t * 0.55) % 1;
      if (cyc < 0.3) {
        // Squat down
        const k = cyc / 0.3;
        rootY = -0.45 * k;
        torsoX = 0.9 * k;
        thighLX = -1.3 * k;
        thighRX = -1.3 * k;
        shinLX = 1.4 * k;
        shinRX = 1.4 * k;
        armLX = -1.2 * k;
        armRX = -1.2 * k;
      } else if (cyc < 0.7) {
        // Plank phase
        rootY = -0.62;
        rootRotX = 1.45;
        armLX = -1.45;
        armRX = -1.45;
      } else {
        // Jump up
        const k = Math.sin(((cyc - 0.7) / 0.3) * Math.PI);
        rootY = 0.22 * k;
        armLZ = 2.8 * k + 0.15;
        armRZ = -2.8 * k - 0.15;
      }
    } else if (kind === "mountain-climbers") {
      const p = Math.sin(t * 7.5);
      rootY = 0.32;
      rootRotX = 1.42;
      rootRotY = 0.85;
      armLX = -1.42;
      armRX = -1.42;
      thighLX = p > 0 ? -1.1 * p : 0.1;
      shinLX = p > 0 ? 1.2 * p : 0;
      thighRX = p < 0 ? 1.1 * p : 0.1;
      shinRX = p < 0 ? -1.2 * p : 0;
    } else if (kind === "high-knees") {
      const p = Math.sin(t * 7.5);
      rootY = Math.abs(p) * 0.08;
      thighLX = p > 0 ? -1.35 * p : 0.25 * -p;
      shinLX = p > 0 ? 1.35 * p : 0.4;
      thighRX = p < 0 ? 1.35 * p : 0.25 * p;
      shinRX = p < 0 ? -1.35 * p : 0.4;
      armLX = -0.6 * -p;
      armRX = -0.6 * p;
      foreLX = -1.3;
      foreRX = -1.3;
    } else if (kind === "jump-rope") {
      const hop = Math.abs(Math.sin(t * 6.5));
      rootY = hop * 0.12;
      armLZ = 0.42;
      armRZ = -0.42;
      foreLX = -0.95 + Math.sin(t * 13) * 0.22;
      foreRX = -0.95 + Math.sin(t * 13) * 0.22;
      shinLX = hop * 0.22;
      shinRX = hop * 0.22;
    } else if (kind === "squat-jumps") {
      const cyc = (t * 0.75) % 1;
      if (cyc < 0.55) {
        const k = Math.sin((cyc / 0.55) * Math.PI);
        rootY = -0.35 * k;
        torsoX = 0.4 * k;
        thighLX = -1.2 * k;
        thighRX = -1.2 * k;
        shinLX = 1.3 * k;
        shinRX = 1.3 * k;
        armLX = -0.7 * k;
        armRX = -0.7 * k;
      } else {
        const k = Math.sin(((cyc - 0.55) / 0.45) * Math.PI);
        rootY = 0.26 * k;
        armLZ = 2.7 * k + 0.14;
        armRZ = -2.7 * k - 0.14;
      }
    }

    if (rootRef.current) {
      rootRef.current.position.y = rootY;
      rootRef.current.rotation.x = rootRotX;
      rootRef.current.rotation.y = rootRotY;
    }
    if (torsoRef.current) torsoRef.current.rotation.x = torsoX;
    if (headRef.current) headRef.current.rotation.x = headX;
    if (armLRef.current) {
      armLRef.current.rotation.x = armLX;
      armLRef.current.rotation.z = armLZ;
    }
    if (armRRef.current) {
      armRRef.current.rotation.x = armRX;
      armRRef.current.rotation.z = armRZ;
    }
    if (foreLRef.current) foreLRef.current.rotation.x = foreLX;
    if (foreRRef.current) foreRRef.current.rotation.x = foreRX;
    if (thighLRef.current) {
      thighLRef.current.rotation.x = thighLX;
      thighLRef.current.rotation.z = thighLZ;
    }
    if (thighRRef.current) {
      thighRRef.current.rotation.x = thighRX;
      thighRRef.current.rotation.z = thighRZ;
    }
    if (shinLRef.current) shinLRef.current.rotation.x = shinLX;
    if (shinRRef.current) shinRRef.current.rotation.x = shinRX;

    if (barRef.current) {
      barRef.current.position.set(barPos[0], barPos[1], barPos[2]);
      barRef.current.rotation.x = barRotX;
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
      {/* Gym bench only when bench-pressing */}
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

      {/* Real 3D Barbell with user's selected plates */}
      {showBarbell && (
        <group ref={barRef}>
          <Barbell barKg={barKg} plates={plates} />
        </group>
      )}

      {/* Athletic Human Figure */}
      <group ref={rootRef} scale={[bodyBuild.w, 1, bodyBuild.d]}>
        <group ref={pelvisRef} position={[0, 0.96, 0]}>
          <mesh position={[0, -0.05, 0]} scale={[1.05, 0.8, 0.8]}>
            <sphereGeometry args={[0.145, 16, 12]} />
            <meshStandardMaterial color={shorts} roughness={0.8} />
          </mesh>

          <group ref={torsoRef}>
            {/* Athletic V-taper waist & chest */}
            <mesh position={[0, 0.15, 0]} scale={[0.96, 1.0, 0.72]}>
              <cylinderGeometry args={[0.155, 0.125, 0.28, 16]} />
              <meshStandardMaterial color={shirt} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.38, 0.01]} scale={[1.18, 1.0, 0.78]}>
              <cylinderGeometry args={[0.17, 0.14, 0.26, 16]} />
              <meshStandardMaterial color={shirt} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.51, 0]} scale={[1.55, 0.42, 0.76]}>
              <sphereGeometry args={[0.13, 16, 12]} />
              <meshStandardMaterial color={shirt} roughness={0.78} />
            </mesh>

            {/* Neck & Sculpted Head */}
            <mesh position={[0, 0.57, 0.005]}>
              <cylinderGeometry args={[0.048, 0.058, 0.12, 14]} />
              <meshStandardMaterial color={skin} roughness={0.68} />
            </mesh>
            <group ref={headRef} position={[0, 0.72, 0.01]}>
              <mesh scale={[0.88, 1.08, 0.94]}>
                <sphereGeometry args={[0.125, 20, 16]} />
                <meshStandardMaterial color={skin} roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.048, -0.014]} scale={[0.92, 0.85, 0.96]}>
                <sphereGeometry args={[0.122, 18, 12]} />
                <meshStandardMaterial color={hair} roughness={0.85} />
              </mesh>
              <mesh position={[0, -0.008, 0.115]}>
                <boxGeometry args={[0.018, 0.036, 0.022]} />
                <meshStandardMaterial color={skin} roughness={0.65} />
              </mesh>
              {bodyBuild.bun && (
                <mesh position={[0, 0.11, -0.11]}>
                  <sphereGeometry args={[0.055, 12, 10]} />
                  <meshStandardMaterial color={hair} roughness={0.85} />
                </mesh>
              )}
              {bodyBuild.visor && (
                <mesh position={[0, 0.02, 0.112]}>
                  <boxGeometry args={[0.14, 0.034, 0.03]} />
                  <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.4} roughness={0.2} />
                </mesh>
              )}
            </group>

            {/* Left & Right Athletic Arms */}
            <group ref={armLRef} position={[0.21, 0.49, 0]}>
              <mesh>
                <sphereGeometry args={[0.062, 12, 10]} />
                <meshStandardMaterial color={shirt} roughness={0.78} />
              </mesh>
              <mesh position={[0, -0.15, 0]}>
                <capsuleGeometry args={[0.048, 0.21, 6, 12]} />
                <meshStandardMaterial color={skin} roughness={0.68} />
              </mesh>
              <group ref={foreLRef} position={[0, -0.3, 0]}>
                <mesh position={[0, -0.145, 0]}>
                  <capsuleGeometry args={[0.04, 0.21, 6, 12]} />
                  <meshStandardMaterial color={skin} roughness={0.68} />
                </mesh>
                {/* Wrist wrap + hand */}
                <mesh position={[0, -0.26, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.05, 10]} />
                  <meshStandardMaterial color={accent} roughness={0.6} />
                </mesh>
                <mesh position={[0, -0.32, 0]}>
                  <sphereGeometry args={[0.044, 12, 10]} />
                  <meshStandardMaterial color={skin} roughness={0.68} />
                </mesh>
              </group>
            </group>

            <group ref={armRRef} position={[-0.21, 0.49, 0]}>
              <mesh>
                <sphereGeometry args={[0.062, 12, 10]} />
                <meshStandardMaterial color={shirt} roughness={0.78} />
              </mesh>
              <mesh position={[0, -0.15, 0]}>
                <capsuleGeometry args={[0.048, 0.21, 6, 12]} />
                <meshStandardMaterial color={skin} roughness={0.68} />
              </mesh>
              <group ref={foreRRef} position={[0, -0.3, 0]}>
                <mesh position={[0, -0.145, 0]}>
                  <capsuleGeometry args={[0.04, 0.21, 6, 12]} />
                  <meshStandardMaterial color={skin} roughness={0.68} />
                </mesh>
                <mesh position={[0, -0.26, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.05, 10]} />
                  <meshStandardMaterial color={accent} roughness={0.6} />
                </mesh>
                <mesh position={[0, -0.32, 0]}>
                  <sphereGeometry args={[0.044, 12, 10]} />
                  <meshStandardMaterial color={skin} roughness={0.68} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Left & Right Legs + Training Shoes */}
          {[
            { refT: thighLRef, refS: shinLRef, x: 0.105 },
            { refT: thighRRef, refS: shinRRef, x: -0.105 },
          ].map((leg, i) => (
            <group key={i} ref={leg.refT} position={[leg.x, -0.13, 0]}>
              <mesh position={[0, -0.18, 0]}>
                <capsuleGeometry args={[0.072, 0.27, 6, 12]} />
                <meshStandardMaterial color={shorts} roughness={0.82} />
              </mesh>
              <group ref={leg.refS} position={[0, -0.39, 0]}>
                <mesh position={[0, -0.175, 0]}>
                  <capsuleGeometry args={[0.054, 0.28, 6, 12]} />
                  <meshStandardMaterial color={skin} roughness={0.7} />
                </mesh>
                {/* Training shoe */}
                <mesh position={[0, -0.38, 0.04]}>
                  <boxGeometry args={[0.11, 0.065, 0.23]} />
                  <meshStandardMaterial color="#1f2329" roughness={0.75} />
                </mesh>
                <mesh position={[0, -0.415, 0.04]}>
                  <boxGeometry args={[0.114, 0.022, 0.235]} />
                  <meshStandardMaterial color={accent} roughness={0.6} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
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
  modelStyle = "athletic",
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

  const fallback = (
    <div className="flex h-full w-full items-center justify-center bg-[#14161b] font-mono text-xs text-paper/60 uppercase">
      3D Trainer Ready ({kind})
    </div>
  );

  if (!canWebGL || lost) return fallback;

  return (
    <WorkoutErrorBoundary fallback={fallback}>
      <Canvas
        dpr={[1, 1.25]}
        camera={{ position: [0.8, 1.65, 3.8], fov: 40 }}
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

        <ambientLight intensity={0.62} color="#b8c9e8" />
        <directionalLight position={[4, 7, 4]} intensity={1.3} color="#ffffff" />
        <directionalLight position={[-4, 3, -3]} intensity={0.6} color="#ff8c42" />

        {/* Oak lifting platform & gym floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[18, 18]} />
          <meshStandardMaterial color="#181b22" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.005, 0]}>
          <boxGeometry args={[2.6, 0.02, 2.0]} />
          <meshStandardMaterial color="#6e5239" roughness={0.85} />
        </mesh>

        <AthleteFigure
          kind={kind}
          paused={paused}
          barKg={barKg}
          plates={plates}
          speedMul={speedMul}
          pauseBottom={pauseBottom}
          weighted={weighted}
          modelStyle={modelStyle}
        />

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
