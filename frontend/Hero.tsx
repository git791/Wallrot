import { Canvas, useFrame } from "@react-three/fiber";
import { Float, RoundedBox } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import { MathUtils, type Group } from "three";

type Props = {
  progress: { current: number };
  selected: number | null;
  onSelect: (index: number) => void;
};

const POSTERS: { pos: [number, number, number]; color: string; label: string }[] = [
  { pos: [-2.05, 0.45, -0.05], color: "#FFFFFF", label: "Fire Exit" },
  { pos: [-0.68, -0.35, 0.04], color: "#CFE3F7", label: "988 Helpline" },
  { pos: [0.68, 0.38, -0.03], color: "#FFFFFF", label: "Choking Aid" },
  { pos: [2.05, -0.3, 0.05], color: "#FFDFA8", label: "Form I-9" },
];
const STALE = 2;

function Wall({ progress, selected, onSelect }: Props) {
  const wall = useRef<Group>(null);
  const refs = useRef<Array<Group | null>>([]);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    document.body.style.cursor = hovered !== null ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered]);

  useFrame(({ pointer }, dt) => {
    const w = wall.current;
    if (!w) return;
    const targetRotY = selected !== null ? 0 : pointer.x * 0.1;
    const targetRotX = selected !== null ? 0 : -pointer.y * 0.05;
    w.rotation.y = MathUtils.damp(w.rotation.y, targetRotY, 4, dt);
    w.rotation.x = MathUtils.damp(w.rotation.x, targetRotX, 4, dt);

    const scrollLift = MathUtils.smoothstep(progress.current, 0.15, 0.6);

    POSTERS.forEach((p, i) => {
      const g = refs.current[i];
      if (!g) return;
      const isSelected = selected === i;
      const isHovered = hovered === i;

      let targetZ = 0;
      let targetX = p.pos[0];
      let targetY = p.pos[1];
      let targetTilt = p.pos[2];
      let targetScale = 1;

      if (isSelected) {
        targetX = 0;
        targetY = 0;
        targetZ = 1.9;
        targetTilt = 0;
        targetScale = 1.18;
      } else {
        if (i === STALE) {
          targetZ = scrollLift * 0.85;
          targetTilt = p.pos[2] - scrollLift * 0.06;
        }
        if (isHovered && selected === null) {
          targetZ += 0.35;
          targetScale = 1.05;
        }
        if (selected !== null) {
          targetZ -= 0.4;
          targetScale = 0.94;
        }
      }

      g.position.x = MathUtils.damp(g.position.x, targetX, 7, dt);
      g.position.y = MathUtils.damp(g.position.y, targetY, 7, dt);
      g.position.z = MathUtils.damp(g.position.z, targetZ, 7, dt);
      g.rotation.z = MathUtils.damp(g.rotation.z, targetTilt, 7, dt);
      const s = MathUtils.damp(g.scale.x, targetScale, 7, dt);
      g.scale.setScalar(s);
    });
  });

  return (
    <group ref={wall} scale={0.88}>
      {POSTERS.map((p, i) => (
        <group
          key={p.label}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[p.pos[0], p.pos[1], 0]}
          rotation={[0, 0, p.pos[2]]}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(i);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(i);
          }}
          onPointerOut={() => setHovered((cur) => (cur === i ? null : cur))}
        >
          <RoundedBox args={[1.18, 1.62, 0.03]} radius={0.015} castShadow>
            <meshStandardMaterial color={p.color} roughness={0.95} />
          </RoundedBox>
          {[0.52, 0.28, 0.1, -0.08, -0.26].map((line, k) => (
            <mesh key={k} position={[k ? -0.07 : 0, line, 0.02]}>
              <planeGeometry args={[k ? 0.76 : 0.9, k ? 0.048 : 0.13]} />
              <meshBasicMaterial
                color={i === STALE && k === 2 ? "#A63D22" : "#12283A"}
                opacity={k ? (i === STALE && k === 2 ? 0.75 : 0.35) : 0.9}
                transparent
              />
            </mesh>
          ))}
          <mesh position={[0, 0.72, 0.05]}>
            <sphereGeometry args={[0.052, 24, 24]} />
            <meshStandardMaterial color={i === STALE ? "#A63D22" : "#12283A"} roughness={0.4} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, -0.08]} receiveShadow>
        <planeGeometry args={[14, 8]} />
        <shadowMaterial opacity={0.1} />
      </mesh>
    </group>
  );
}

export default function Hero({ progress, selected, onSelect }: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ alpha: true }}
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      onPointerMissed={() => {
        if (selected !== null) onSelect(-1);
      }}
      aria-label="Four interactive posters pinned to a wall; click any poster to inspect it"
      role="img"
    >
      <ambientLight intensity={1.7} />
      <directionalLight position={[3, 4, 5]} intensity={1.3} castShadow />
      <Float speed={1.1} rotationIntensity={0.04} floatIntensity={0.12}>
        <Wall progress={progress} selected={selected} onSelect={onSelect} />
      </Float>
    </Canvas>
  );
}
