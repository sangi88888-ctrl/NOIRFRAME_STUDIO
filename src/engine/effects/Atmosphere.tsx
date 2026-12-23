import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { EpisodeConfig } from "../../schema/episodeSchema";
import { mulberry32, smoothstep } from "../math";

interface Props {
  config: EpisodeConfig;
}

export const Atmosphere: React.FC<Props> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tSec = frame / fps;

  const dustCount =
    config.qualityPreset === "low" ? 70 : config.qualityPreset === "medium" ? 130 : 210;

  const dustData = useMemo(() => {
    const rng = mulberry32(9901);
    return Array.from({ length: dustCount }).map(() => ({
      x: (rng() - 0.5) * 9,
      y: 0.2 + rng() * 5.2,
      z: 2 - rng() * 18,
      vx: (rng() - 0.5) * 0.16,
      vy: 0.06 + rng() * 0.12,
      phase: rng() * Math.PI * 2,
    }));
  }, [dustCount]);

  const dustGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(dustCount * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [dustCount]);

  const attr = dustGeometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < dustCount; i++) {
    const d = dustData[i];
    const x = d.x + Math.sin(tSec * 0.7 + d.phase) * 0.22 + d.vx * tSec;
    const y = 0.2 + ((d.y + d.vy * tSec) % 5.2);
    const z = d.z;
    attr.setXYZ(i, x, y, z);
  }
  attr.needsUpdate = true;

  const rainCount = config.effects.rain > 0 ? 120 : 0;
  const rainData = useMemo(() => {
    const rng = mulberry32(31415);
    return Array.from({ length: rainCount }).map(() => ({
      x: (rng() - 0.5) * 14,
      y: rng() * 8,
      z: 2 - rng() * 20,
      spd: 7 + rng() * 4,
    }));
  }, [rainCount]);

  const distantEvt = config.lightingEvents.find((e) => e.type === "distantLightOn");
  const rayAlpha =
    distantEvt && frame >= distantEvt.startFrame
      ? smoothstep(distantEvt.startFrame, distantEvt.startFrame + 20, frame) * 0.18
      : 0.0;

  return (
    <group name="atmosphere_layer">
      {config.effects.dust > 0 && (
        <points geometry={dustGeometry}>
          <pointsMaterial
            color="#d8e4ff"
            size={0.048}
            transparent
            opacity={0.45 * config.effects.dust}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}

      {config.effects.lightRays && rayAlpha > 0.01 && (
        <group position={[0, 2.25, -10.8]} rotation={[Math.PI * 0.5 - 0.18, 0, 0]}>
          <mesh>
            <coneGeometry args={[3.1, 6.2, 24, 1, true]} />
            <meshBasicMaterial
              color="#ff9d42"
              transparent
              opacity={rayAlpha}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}

      {config.effects.lightRays && (
        <group position={[-0.6, 3.6, -2.5]} rotation={[0.1, 0, -0.18]}>
          <mesh>
            <coneGeometry args={[2.6, 7.2, 20, 1, true]} />
            <meshBasicMaterial
              color="#7cb2ff"
              transparent
              opacity={0.045}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}

      {rainCount > 0 &&
        rainData.map((r, i) => {
          const y = 7.5 - ((r.y + r.spd * tSec) % 7.5);
          return (
            <mesh key={`rain_${i}`} position={[r.x, y, r.z]}>
              <boxGeometry args={[0.012, 0.42, 0.012]} />
              <meshBasicMaterial
                color="#b8d0f2"
                transparent
                opacity={0.28 * config.effects.rain}
                depthWrite={false}
              />
            </mesh>
          );
        })}
    </group>
  );
};
