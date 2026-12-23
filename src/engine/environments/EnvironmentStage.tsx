import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { EpisodeConfig } from "../../schema/episodeSchema";
import { applyEasing, clamp, lerp, mulberry32, smoothstep } from "../math";

interface Props {
  config: EpisodeConfig;
}

export const EnvironmentStage: React.FC<Props> = ({ config }) => {
  const frame = useCurrentFrame();

  const distantEvt = config.lightingEvents.find((e) => e.type === "distantLightOn");
  let doorGlow = 0;
  if (distantEvt && frame >= distantEvt.startFrame) {
    const dt = frame - distantEvt.startFrame;
    const flick = dt < 8 ? (dt % 3 === 0 ? 1.0 : 0.15) : smoothstep(8, 22, dt);
    doorGlow = flick * distantEvt.intensity;
  }

  const megaEvt = config.lightingEvents.find((e) => e.type === "megastructureReveal");
  const megaProgress = megaEvt
    ? applyEasing(
        clamp((frame - megaEvt.startFrame) / Math.max(1, megaEvt.durationFrames), 0, 1),
        "easeOutCubic",
      )
    : 1;

  const beaconOn = Math.sin(frame * 0.22) > 0.25 ? 1 : 0.15;

  const mats = useMemo(() => {
    const wetFloor = new THREE.MeshStandardMaterial({
      color: "#111620",
      roughness: 0.22,
      metalness: 0.45,
    });
    const concrete = new THREE.MeshStandardMaterial({
      color: "#1d232e",
      roughness: 0.85,
      metalness: 0.08,
    });
    const concreteDark = new THREE.MeshStandardMaterial({
      color: "#13171f",
      roughness: 0.9,
      metalness: 0.1,
    });
    const steel = new THREE.MeshStandardMaterial({
      color: "#2a313e",
      roughness: 0.36,
      metalness: 0.82,
    });
    const puddle = new THREE.MeshStandardMaterial({
      color: "#0b1019",
      roughness: 0.06,
      metalness: 0.88,
    });
    const seam = new THREE.MeshBasicMaterial({
      color: "#080b10",
    });
    return { wetFloor, concrete, concreteDark, steel, puddle, seam };
  }, []);

  const pillarsZ = useMemo(() => [1.5, -2.0, -5.5, -9.0, -12.5], []);
  const bgTowers = useMemo(() => {
    const rng = mulberry32(4049);
    return Array.from({ length: 12 }).map((_, i) => ({
      x: (i - 5.5) * 4.8 + (rng() - 0.5) * 1.4,
      z: -34 - rng() * 20,
      w: 2.2 + rng() * 2.5,
      h: 12 + rng() * 22,
      d: 2.4 + rng() * 2.0,
    }));
  }, []);

  const isOutdoor =
    config.environment === "DARK_CITY" ||
    config.environment === "ROOFTOP" ||
    config.environment === "FOREST" ||
    config.environment === "OPEN_LANDSCAPE";

  return (
    <group name={`environment_${config.environment}`}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -8]}
        material={mats.wetFloor}
        receiveShadow
      >
        <planeGeometry args={[60, 80]} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -5.5]} material={mats.puddle}>
        <planeGeometry args={[2.4, 9.5]} />
      </mesh>

      {[-12, -10, -8, -6, -4, -2, 0, 2, 4].map((z) => (
        <mesh
          key={`seam_${z}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.006, z]}
          material={mats.seam}
        >
          <planeGeometry args={[9, 0.04]} />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.4, 0.008, -5.5]}>
        <planeGeometry args={[0.045, 16]} />
        <meshBasicMaterial color="#ff9d47" transparent opacity={0.18 + doorGlow * 0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.4, 0.008, -5.5]}>
        <planeGeometry args={[0.045, 16]} />
        <meshBasicMaterial color="#ff9d47" transparent opacity={0.18 + doorGlow * 0.35} />
      </mesh>

      {!isOutdoor &&
        pillarsZ.map((z) => (
          <group key={`pillar_row_${z}`} position={[0, 0, z]}>
            <mesh position={[-3.2, 3.0, 0]} material={mats.concrete} castShadow receiveShadow>
              <boxGeometry args={[0.9, 6.0, 0.85]} />
            </mesh>
            <mesh position={[3.2, 3.0, 0]} material={mats.concrete} castShadow receiveShadow>
              <boxGeometry args={[0.9, 6.0, 0.85]} />
            </mesh>
            <mesh position={[-3.2, 0.25, 0]} material={mats.steel}>
              <boxGeometry args={[1.02, 0.5, 0.96]} />
            </mesh>
            <mesh position={[3.2, 0.25, 0]} material={mats.steel}>
              <boxGeometry args={[1.02, 0.5, 0.96]} />
            </mesh>
            <mesh position={[0, 5.85, 0]} material={mats.concreteDark}>
              <boxGeometry args={[7.4, 0.55, 0.7]} />
            </mesh>
            <mesh position={[-2.74, 2.2, 0]}>
              <boxGeometry args={[0.03, 1.35, 0.08]} />
              <meshBasicMaterial color="#6ca8ff" transparent opacity={0.32} />
            </mesh>
            <mesh position={[2.74, 2.2, 0]}>
              <boxGeometry args={[0.03, 1.35, 0.08]} />
              <meshBasicMaterial color="#6ca8ff" transparent opacity={0.32} />
            </mesh>
          </group>
        ))}

      {!isOutdoor && (
        <>
          <mesh position={[-3.9, 1.9, -5.5]} material={mats.concreteDark} receiveShadow>
            <boxGeometry args={[0.4, 3.8, 18]} />
          </mesh>
          <mesh position={[3.9, 1.9, -5.5]} material={mats.concreteDark} receiveShadow>
            <boxGeometry args={[0.4, 3.8, 18]} />
          </mesh>
        </>
      )}

      <group position={[0, 0, -13.0]}>
        <mesh position={[-1.45, 2.0, 0]} material={mats.steel} castShadow>
          <boxGeometry args={[0.35, 4.0, 0.65]} />
        </mesh>
        <mesh position={[1.45, 2.0, 0]} material={mats.steel} castShadow>
          <boxGeometry args={[0.35, 4.0, 0.65]} />
        </mesh>
        <mesh position={[0, 3.9, 0]} material={mats.steel} castShadow>
          <boxGeometry args={[3.25, 0.45, 0.72]} />
        </mesh>
        <mesh position={[0, 3.55, 0.35]}>
          <boxGeometry args={[2.1, 0.09, 0.14]} />
          <meshBasicMaterial
            color={doorGlow > 0.2 ? "#ffbe73" : "#222938"}
            transparent
            opacity={0.35 + doorGlow * 0.65}
          />
        </mesh>
        <mesh position={[0, 1.9, -1.65]}>
          <planeGeometry args={[2.65, 3.65]} />
          <meshBasicMaterial
            color="#ff9940"
            transparent
            opacity={0.04 + doorGlow * 0.88}
          />
        </mesh>
        <mesh position={[-1.6, 1.9, -0.85]} material={mats.concreteDark}>
          <boxGeometry args={[0.25, 3.8, 1.8]} />
        </mesh>
        <mesh position={[1.6, 1.9, -0.85]} material={mats.concreteDark}>
          <boxGeometry args={[0.25, 3.8, 1.8]} />
        </mesh>
        <mesh position={[0, 0.03, 0.1]} material={mats.steel}>
          <boxGeometry args={[2.9, 0.06, 0.6]} />
        </mesh>
      </group>

      <group
        name="colossal_megastructure"
        position={[0, lerp(-11, 0, megaProgress), -28]}
      >
        <mesh position={[0, 15, 0]} material={mats.concreteDark}>
          <boxGeometry args={[11.5, 32, 6.0]} />
        </mesh>
        <mesh position={[-6.4, 12, 0.8]} material={mats.concrete}>
          <boxGeometry args={[1.6, 26, 4.5]} />
        </mesh>
        <mesh position={[6.4, 12, 0.8]} material={mats.concrete}>
          <boxGeometry args={[1.6, 26, 4.5]} />
        </mesh>
        <mesh position={[0, 14.5, 3.04]}>
          <planeGeometry args={[0.38, 22]} />
          <meshBasicMaterial
            color="#ffb463"
            transparent
            opacity={0.12 + megaProgress * 0.55}
          />
        </mesh>
        {[8, 12, 16, 20].map((y) => (
          <mesh key={`slit_${y}`} position={[0, y, 3.04]}>
            <planeGeometry args={[7.2, 0.16]} />
            <meshBasicMaterial
              color="#6ea8ff"
              transparent
              opacity={0.08 + megaProgress * 0.32}
            />
          </mesh>
        ))}
        <mesh position={[-4.5, 31.4, 2.2]}>
          <sphereGeometry args={[0.28, 10, 10]} />
          <meshBasicMaterial color="#ff2a3c" transparent opacity={beaconOn} />
        </mesh>
        <mesh position={[4.5, 31.4, 2.2]}>
          <sphereGeometry args={[0.28, 10, 10]} />
          <meshBasicMaterial color="#ff2a3c" transparent opacity={beaconOn} />
        </mesh>
      </group>

      {bgTowers.map((t, i) => (
        <mesh
          key={`tower_${i}`}
          position={[t.x, t.h * 0.5, t.z]}
          material={mats.concreteDark}
        >
          <boxGeometry args={[t.w, t.h, t.d]} />
        </mesh>
      ))}
    </group>
  );
};
