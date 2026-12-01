"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import type { Group, Points } from "three";

export type PoseName = "lotus" | "tree" | "warrior" | "child";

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
type Pose = { rootY: number; rot: Record<Joint, [number, number, number]> };

const P: Record<PoseName, Pose> = {
  lotus: {
    rootY: -0.62,
    rot: {
      torso: [0.1, 0, 0],
      head: [-0.12, 0, 0],
      armL: [0, 0, 0.62],
      armR: [0, 0, -0.62],
      foreL: [-1.15, 0, 0],
      foreR: [-1.15, 0, 0],
      thighL: [-1.5, 0, 0.55],
      thighR: [-1.5, 0, -0.55],
      shinL: [1.9, 0, 0.75],
      shinR: [1.9, 0, -0.75],
    },
  },
  tree: {
    rootY: 0.06,
    rot: {
      torso: [0, 0, 0],
      head: [0.08, 0, 0],
      armL: [0, 0, 2.62],
      armR: [0, 0, -2.62],
      foreL: [0, 0, 0.35],
      foreR: [0, 0, -0.35],
      thighL: [0, 0, 0.04],
      thighR: [-0.4, 0, -2.15],
      shinL: [0, 0, 0],
      shinR: [1.9, 0, 1.4],
    },
  },
  warrior: {
    rootY: -0.26,
    rot: {
      torso: [0, 0.18, 0],
      head: [0, 0.4, 0],
      armL: [0, 0, 1.5],
      armR: [0, 0, -1.5],
      foreL: [0, 0, 0],
      foreR: [0, 0, 0],
      thighL: [-1.25, 0, 0.12],
      thighR: [0.55, 0, -0.16],
      shinL: [1.3, 0, 0],
      shinR: [0.18, 0, 0],
    },
  },
  child: {
    rootY: -0.5,
    rot: {
      torso: [1.3, 0, 0],
      head: [0.5, 0, 0],
      armL: [-1.55, 0, 0.28],
      armR: [-1.55, 0, -0.28],
      foreL: [-0.2, 0, 0],
      foreR: [-0.2, 0, 0],
      thighL: [1.3, 0, 0.16],
      thighR: [1.3, 0, -0.16],
      shinL: [-2.3, 0, 0],
      shinR: [-2.3, 0, 0],
    },
  },
};

function Figure({ pose }: { pose: PoseName }) {
  const root = useRef<Group>(null);
  const joints = useRef<Record<Joint, Group | null>>({
    torso: null, head: null, armL: null, armR: null,
    foreL: null, foreR: null, thighL: null, thighR: null, shinL: null, shinR: null,
  });
  const skin = "#c8a37f";
  const cloth = "#7a2e22";

  useFrame((state, delta) => {
    const target = P[pose];
    const k = 1 - Math.exp(-delta * 3.2);
    if (root.current) {
      root.current.position.y += (target.rootY - root.current.position.y) * k;
    }
    JOINTS.forEach((j) => {
      const el = joints.current[j];
      if (!el) return;
      const t = target.rot[j];
      el.rotation.x += (t[0] - el.rotation.x) * k;
      el.rotation.y += (t[1] - el.rotation.y) * k;
      el.rotation.z += (t[2] - el.rotation.z) * k;
    });
    const breath = 1 + Math.sin(state.clock.elapsedTime * 1.1) * 0.018;
    if (joints.current.torso) joints.current.torso.scale.set(breath, 1, breath);
  });

  const cap = (r: number, len: number) => [r, len, 4, 10] as [number, number, number, number];

  return (
    <group ref={root} position={[0, 0, 0]}>
      <group position={[0, 0.98, 0]}>
        {/* pelvis + torso */}
        <group ref={(el) => { joints.current.torso = el; }}>
          <mesh position={[0, 0.1, 0]}>
            <capsuleGeometry args={cap(0.13, 0.34)} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <capsuleGeometry args={cap(0.145, 0.2)} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>

          {/* head */}
          <group ref={(el) => { joints.current.head = el; }} position={[0, 0.66, 0]}>
            <mesh>
              <sphereGeometry args={[0.135, 24, 18]} />
              <meshStandardMaterial color={skin} roughness={0.7} />
            </mesh>
          </group>

          {/* arms */}
          <group ref={(el) => { joints.current.armL = el; }} position={[0.2, 0.5, 0]}>
            <mesh position={[0, -0.17, 0]}>
              <capsuleGeometry args={cap(0.055, 0.24)} />
              <meshStandardMaterial color={skin} roughness={0.75} />
            </mesh>
            <group ref={(el) => { joints.current.foreL = el; }} position={[0, -0.33, 0]}>
              <mesh position={[0, -0.16, 0]}>
                <capsuleGeometry args={cap(0.048, 0.24)} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.33, 0]}>
                <sphereGeometry args={[0.06, 14, 12]} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
            </group>
          </group>
          <group ref={(el) => { joints.current.armR = el; }} position={[-0.2, 0.5, 0]}>
            <mesh position={[0, -0.17, 0]}>
              <capsuleGeometry args={cap(0.055, 0.24)} />
              <meshStandardMaterial color={skin} roughness={0.75} />
            </mesh>
            <group ref={(el) => { joints.current.foreR = el; }} position={[0, -0.33, 0]}>
              <mesh position={[0, -0.16, 0]}>
                <capsuleGeometry args={cap(0.048, 0.24)} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.33, 0]}>
                <sphereGeometry args={[0.06, 14, 12]} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
            </group>
          </group>

          {/* legs */}
          <group ref={(el) => { joints.current.thighL = el; }} position={[0.1, -0.16, 0]}>
            <mesh position={[0, -0.2, 0]}>
              <capsuleGeometry args={cap(0.07, 0.3)} />
              <meshStandardMaterial color={cloth} roughness={0.85} />
            </mesh>
            <group ref={(el) => { joints.current.shinL = el; }} position={[0, -0.4, 0]}>
              <mesh position={[0, -0.19, 0]}>
                <capsuleGeometry args={cap(0.058, 0.3)} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.4, 0.05]}>
                <boxGeometry args={[0.11, 0.06, 0.22]} />
                <meshStandardMaterial color={skin} roughness={0.8} />
              </mesh>
            </group>
          </group>
          <group ref={(el) => { joints.current.thighR = el; }} position={[-0.1, -0.16, 0]}>
            <mesh position={[0, -0.2, 0]}>
              <capsuleGeometry args={cap(0.07, 0.3)} />
              <meshStandardMaterial color={cloth} roughness={0.85} />
            </mesh>
            <group ref={(el) => { joints.current.shinR = el; }} position={[0, -0.4, 0]}>
              <mesh position={[0, -0.19, 0]}>
                <capsuleGeometry args={cap(0.058, 0.3)} />
                <meshStandardMaterial color={skin} roughness={0.75} />
              </mesh>
              <mesh position={[0, -0.4, 0.05]}>
                <boxGeometry args={[0.11, 0.06, 0.22]} />
                <meshStandardMaterial color={skin} roughness={0.8} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

function Incense() {
  const ref = useRef<Points>(null);
  const { positions, speeds } = useMemo(() => {
    const n = 140;
    const p = new Float32Array(n * 3);
    const s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (Math.random() - 0.5) * 0.5;
      p[i * 3 + 1] = Math.random() * 3;
      p[i * 3 + 2] = 1.1 + (Math.random() - 0.5) * 0.4;
      s[i] = 0.12 + Math.random() * 0.25;
    }
    return { positions: p, speeds: s };
  }, []);

  useFrame((_, delta) => {
    const pts = ref.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute("position") as unknown as
      | { array: Float32Array; needsUpdate: boolean }
      | undefined;
    if (!attr) return;
    const arr = attr.array;
    for (let i = 0; i < speeds.length; i++) {
      arr[i * 3 + 1] += speeds[i] * delta;
      arr[i * 3] += Math.sin(arr[i * 3 + 1] * 2.2 + i) * delta * 0.14;
      if (arr[i * 3 + 1] > 3.4) {
        arr[i * 3 + 1] = 0.2;
        arr[i * 3] = (Math.random() - 0.5) * 0.4;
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
        size={0.055}
        color="#d9c9a8"
        transparent
        opacity={0.32}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

function Temple() {
  const stone = "#6d6659";
  const darkStone = "#4a443c";
  const timber = "#5b3a2a";
  const roofMat = <meshStandardMaterial color="#2f2a26" roughness={0.9} />;

  const columns = useMemo(() => {
    const pts: [number, number][] = [];
    const w = 1.75;
    for (const x of [-w, 0, w]) {
      pts.push([x, -1.35]);
      pts.push([x, 1.35]);
    }
    return pts;
  }, []);

  return (
    <group>
      {/* courtyard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[24, 48]} />
        <meshStandardMaterial color="#14161a" roughness={1} />
      </mesh>

      {/* steps */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.06 + i * 0.11, 3.1 - i * 0.42]}>
          <boxGeometry args={[4.6 - i * 0.3, 0.12, 0.5]} />
          <meshStandardMaterial color={darkStone} roughness={0.95} />
        </mesh>
      ))}

      {/* platform */}
      <mesh position={[0, 0.4, 0]}>
        <boxGeometry args={[5.2, 0.6, 4.4]} />
        <meshStandardMaterial color={stone} roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.73, 0]}>
        <boxGeometry args={[4.8, 0.08, 4]} />
        <meshStandardMaterial color="#7d7466" roughness={0.9} />
      </mesh>

      {/* columns */}
      {columns.map(([x, z], i) => (
        <group key={i} position={[x, 0.77, z]}>
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[0.4, 0.2, 0.4]} />
            <meshStandardMaterial color={darkStone} roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.14, 0.17, 2.4, 16]} />
            <meshStandardMaterial color={timber} roughness={0.75} />
          </mesh>
          <mesh position={[0, 2.66, 0]}>
            <boxGeometry args={[0.42, 0.16, 0.42]} />
            <meshStandardMaterial color={darkStone} roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* beam ring */}
      <mesh position={[0, 3.55, 0]}>
        <boxGeometry args={[4.6, 0.26, 3.8]} />
        <meshStandardMaterial color={timber} roughness={0.8} />
      </mesh>

      {/* lower roof */}
      <mesh position={[0, 4.3, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[3.9, 1.3, 4]} />
        {roofMat}
      </mesh>
      {/* upper roof */}
      <mesh position={[0, 5.15, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.1, 1.1, 4]} />
        {roofMat}
      </mesh>
      <mesh position={[0, 5.85, 0]}>
        <cylinderGeometry args={[0.06, 0.16, 0.5, 12]} />
        <meshStandardMaterial color="#c9a24f" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* mat */}
      <mesh position={[0, 0.8, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 2.7]} />
        <meshStandardMaterial color="#5d2b21" roughness={0.95} />
      </mesh>

      {/* lanterns */}
      {[-1.9, 1.9].map((x) => (
        <group key={x} position={[x, 1.5, 2.1]}>
          <mesh>
            <sphereGeometry args={[0.17, 18, 14]} />
            <meshStandardMaterial
              color="#ffb45a"
              emissive="#ff9a3c"
              emissiveIntensity={2.4}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.4, 6]} />
            <meshStandardMaterial color="#2a2521" />
          </mesh>
          <pointLight color="#ffa44f" intensity={7} distance={7} decay={2} />
        </group>
      ))}

      {/* hanging bell */}
      <mesh position={[0, 3.2, 1.7]}>
        <coneGeometry args={[0.13, 0.22, 14]} />
        <meshStandardMaterial color="#c9a24f" metalness={0.6} roughness={0.4} />
      </mesh>

      <Incense />
    </group>
  );
}

/** The whole scene: pose is chosen by the page, geometry lives here. */
export default function TempleScene({ pose }: { pose: PoseName }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 2.35, 7.4], fov: 38 }}
      gl={{ antialias: true }}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={["#0e1116"]} />
      <fog attach="fog" args={["#0e1116", 10, 30]} />

      <ambientLight intensity={0.5} color="#5f7396" />
      <directionalLight position={[6, 9, -7]} intensity={1.15} color="#a9c2e8" />
      <directionalLight position={[-5, 3, 6]} intensity={0.35} color="#ff9a5a" />
      <spotLight
        position={[0, 6.5, 1.5]}
        angle={0.7}
        penumbra={0.8}
        intensity={22}
        color="#ffcf9a"
        distance={14}
      />

      <Figure pose={pose} />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.55} scale={16} blur={2.6} far={6} />

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.75}
        maxPolarAngle={1.5}
        autoRotate
        autoRotateSpeed={0.45}
        target={[0, 1.6, 0]}
      />
    </Canvas>
  );
}


