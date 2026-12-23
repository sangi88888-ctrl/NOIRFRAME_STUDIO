import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { AnimationState, CharacterConfig } from "../../schema/episodeSchema";
import { applyEasing, clamp, lerp, lerpAngle, smoothstep } from "../math";

interface Props {
  config: CharacterConfig;
  castShadow?: boolean;
}

function sampleCharacterState(config: CharacterConfig, frame: number) {
  const kfs = config.keyframes;
  if (frame <= kfs[0].frame) {
    return {
      state: kfs[0].state,
      prevState: kfs[0].state,
      blend: 1,
      pos: kfs[0].position,
      rotY: kfs[0].rotationY,
      headYaw: kfs[0].headYaw ?? 0,
      headPitch: kfs[0].headPitch ?? 0,
      speed: 0,
      distanceMoved: 0,
    };
  }

  let dist = 0;
  for (let i = 1; i < kfs.length; i++) {
    const a = kfs[i - 1];
    const b = kfs[i];
    const segDist = Math.hypot(
      b.position[0] - a.position[0],
      b.position[2] - a.position[2],
    );
    if (frame <= b.frame) {
      const span = Math.max(1, b.frame - a.frame);
      const rawT = clamp((frame - a.frame) / span, 0, 1);
      const easedT = applyEasing(rawT, "easeInOutSine");
      const px = lerp(a.position[0], b.position[0], easedT);
      const py = lerp(a.position[1], b.position[1], easedT);
      const pz = lerp(a.position[2], b.position[2], easedT);
      const localDist = Math.hypot(px - a.position[0], pz - a.position[2]);
      return {
        state: b.state,
        prevState: a.state,
        blend: smoothstep(0, 0.3, rawT),
        pos: [px, py, pz] as [number, number, number],
        rotY: lerpAngle(a.rotationY, b.rotationY, applyEasing(rawT, "easeInOutCubic")),
        headYaw: lerp(a.headYaw ?? 0, b.headYaw ?? 0, easedT),
        headPitch: lerp(a.headPitch ?? 0, b.headPitch ?? 0, easedT),
        speed: segDist / (span / 30),
        distanceMoved: dist + localDist,
      };
    }
    dist += segDist;
  }

  const last = kfs[kfs.length - 1];
  return {
    state: last.state,
    prevState: last.state,
    blend: 1,
    pos: last.position,
    rotY: last.rotationY,
    headYaw: last.headYaw ?? 0,
    headPitch: last.headPitch ?? 0,
    speed: 0,
    distanceMoved: dist,
  };
}

function getPoseAngles(
  state: AnimationState,
  tSec: number,
  stridePhase: number,
  speed: number,
) {
  const breathe = Math.sin(tSec * 1.9);
  const pose = {
    pelvisY: 0,
    pelvisTilt: 0,
    spineX: 0.02 + breathe * 0.012,
    spineY: 0,
    headX: 0.02,
    headY: 0,
    lHipX: 0.02,
    rHipX: -0.02,
    lKneeX: 0.05,
    rKneeX: 0.05,
    lAnkleX: -0.03,
    rAnkleX: -0.03,
    lShX: 0.06,
    rShX: -0.04,
    lShZ: 0.14,
    rShZ: -0.14,
    lElbX: -0.18,
    rElbX: -0.16,
  };

  if (state === "walk" || state === "run") {
    const isRun = state === "run";
    const amp = isRun ? 0.85 : clamp(0.42 + speed * 0.14, 0.35, 0.62);
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    pose.pelvisY = Math.abs(c) * (isRun ? 0.07 : 0.036) - 0.018;
    pose.pelvisTilt = s * (isRun ? 0.09 : 0.05);
    pose.spineX = isRun ? 0.18 : 0.06;
    pose.spineY = -s * (isRun ? 0.14 : 0.08);
    pose.headX = isRun ? -0.12 : -0.03;

    pose.lHipX = s * amp;
    pose.rHipX = -s * amp;
    pose.lKneeX = Math.max(0.05, -c * (isRun ? 1.15 : 0.72) + (isRun ? 0.25 : 0.12));
    pose.rKneeX = Math.max(0.05, c * (isRun ? 1.15 : 0.72) + (isRun ? 0.25 : 0.12));
    pose.lAnkleX = -pose.lKneeX * 0.35 + s * 0.18;
    pose.rAnkleX = -pose.rKneeX * 0.35 - s * 0.18;

    pose.lShX = -s * (amp * 0.78);
    pose.rShX = s * (amp * 0.78);
    pose.lElbX = isRun ? -1.15 : -0.32 - Math.max(0, s) * 0.25;
    pose.rElbX = isRun ? -1.15 : -0.32 - Math.max(0, -s) * 0.25;
  } else if (state === "look_around") {
    pose.headY = Math.sin(tSec * 1.45) * 0.42;
    pose.spineY = Math.sin(tSec * 1.45) * 0.12;
  } else if (state === "sit") {
    pose.pelvisY = -0.44;
    pose.lHipX = -1.45;
    pose.rHipX = -1.45;
    pose.lKneeX = 1.48;
    pose.rKneeX = 1.48;
    pose.lShX = -0.55;
    pose.rShX = -0.55;
    pose.lElbX = -0.6;
    pose.rElbX = -0.6;
  } else if (state === "reach" || state === "point") {
    pose.rShX = -1.35;
    pose.rElbX = state === "point" ? -0.1 : -0.32;
    pose.spineX = 0.08;
    pose.spineY = -0.14;
  } else if (state === "hold") {
    pose.lShX = -0.75;
    pose.rShX = -0.75;
    pose.lElbX = -0.95;
    pose.rElbX = -0.95;
  } else if (state === "react") {
    pose.spineX = -0.09;
    pose.lShX = -0.25;
    pose.rShX = -0.25;
    pose.lElbX = -0.55;
    pose.rElbX = -0.55;
    pose.lShZ = 0.28;
    pose.rShZ = -0.28;
  } else if (state === "fall") {
    pose.pelvisY = -0.72;
    pose.spineX = 1.25;
    pose.lShX = -0.9;
    pose.rShX = -0.4;
    pose.lKneeX = 0.55;
    pose.rKneeX = 0.9;
  } else if (state === "turn") {
    pose.spineY = Math.sin(tSec * 2.2) * 0.2;
    pose.headY = Math.sin(tSec * 2.2) * 0.35;
  } else {
    pose.spineY = Math.sin(tSec * 0.85) * 0.03;
    pose.headX = 0.02 + Math.sin(tSec * 1.1) * 0.02;
  }
  return pose;
}

export const FacelessHumanoid: React.FC<Props> = ({ config, castShadow = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const geoms = useMemo(() => {
    const headPts = [
      new THREE.Vector2(0.0, -0.115),
      new THREE.Vector2(0.048, -0.106),
      new THREE.Vector2(0.082, -0.068),
      new THREE.Vector2(0.098, -0.015),
      new THREE.Vector2(0.102, 0.042),
      new THREE.Vector2(0.088, 0.098),
      new THREE.Vector2(0.055, 0.132),
      new THREE.Vector2(0.0, 0.142),
    ];
    const head = new THREE.LatheGeometry(headPts, 24);

    const torsoPts = [
      new THREE.Vector2(0.0, -0.34),
      new THREE.Vector2(0.155, -0.33),
      new THREE.Vector2(0.138, -0.14),
      new THREE.Vector2(0.128, 0.0),
      new THREE.Vector2(0.172, 0.16),
      new THREE.Vector2(0.198, 0.255),
      new THREE.Vector2(0.125, 0.305),
      new THREE.Vector2(0.058, 0.315),
      new THREE.Vector2(0.0, 0.315),
    ];
    const torso = new THREE.LatheGeometry(torsoPts, 20);
    torso.scale(1.06, 1.0, 0.64);

    const upperArm = new THREE.CylinderGeometry(0.046, 0.038, 0.3, 14);
    const forearm = new THREE.CylinderGeometry(0.037, 0.027, 0.28, 14);
    const thigh = new THREE.CylinderGeometry(0.072, 0.054, 0.44, 14);
    const calf = new THREE.CylinderGeometry(0.052, 0.036, 0.43, 14);
    const neck = new THREE.CylinderGeometry(0.046, 0.052, 0.11, 14);
    const pelvis = new THREE.CylinderGeometry(0.135, 0.125, 0.15, 16);
    pelvis.scale(1.04, 1.0, 0.72);
    const jointSphere = new THREE.SphereGeometry(0.044, 12, 12);
    const hand = new THREE.SphereGeometry(0.034, 12, 10);
    hand.scale(0.85, 1.25, 0.6);
    const shoe = new THREE.BoxGeometry(0.092, 0.068, 0.21);

    return {
      head,
      torso,
      upperArm,
      forearm,
      thigh,
      calf,
      neck,
      pelvis,
      jointSphere,
      hand,
      shoe,
    };
  }, []);

  const materials = useMemo(() => {
    const suit = new THREE.MeshStandardMaterial({
      color: config.suitColor,
      roughness: 0.58,
      metalness: 0.22,
    });
    const body = new THREE.MeshStandardMaterial({
      color: config.bodyColor,
      roughness: 0.34,
      metalness: 0.12,
      emissive: new THREE.Color(config.rimColor),
      emissiveIntensity: config.role === "observer" ? 0.28 : 0.08,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: config.accentColor ?? config.rimColor,
      roughness: 0.25,
      metalness: 0.6,
      emissive: new THREE.Color(config.accentColor ?? config.rimColor),
      emissiveIntensity: config.role === "observer" ? 1.15 : 0.55,
    });
    return { suit, body, accent };
  }, [config.suitColor, config.bodyColor, config.rimColor, config.accentColor, config.role]);

  if (frame < config.appearAtFrame) {
    return null;
  }

  const sampled = sampleCharacterState(config, frame);
  const tSec = frame / fps;
  const strideLength = 0.72;
  const stridePhase = (sampled.distanceMoved / strideLength) * Math.PI * 2;
  const p = getPoseAngles(sampled.state, tSec, stridePhase, sampled.speed);

  const scale = config.height / 1.82;

  return (
    <group
      name={`character_${config.id}`}
      position={[sampled.pos[0], sampled.pos[1], sampled.pos[2]]}
      rotation={[0, sampled.rotY, 0]}
      scale={[scale, scale, scale]}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <circleGeometry args={[0.36, 20]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.48} />
      </mesh>

      <group position={[0, 0.94 + p.pelvisY, 0]} rotation={[0, 0, p.pelvisTilt]}>
        <mesh
          geometry={geoms.pelvis}
          material={materials.suit}
          castShadow={castShadow}
          receiveShadow
        />

        <group position={[0, 0.06, 0]} rotation={[p.spineX, p.spineY, 0]}>
          <mesh
            position={[0, 0.29, 0]}
            geometry={geoms.torso}
            material={materials.suit}
            castShadow={castShadow}
            receiveShadow
          />

          <mesh position={[0, 0.56, 0.065]} material={materials.accent}>
            <boxGeometry args={[0.065, 0.014, 0.012]} />
          </mesh>

          <group
            position={[0, 0.61, 0]}
            rotation={[p.headX + sampled.headPitch, p.headY + sampled.headYaw, 0]}
          >
            <mesh position={[0, 0.035, 0]} geometry={geoms.neck} material={materials.body} />
            <mesh
              position={[0, 0.165, 0.01]}
              geometry={geoms.head}
              material={materials.body}
              castShadow={castShadow}
            />
          </group>

          <group position={[0.215, 0.545, 0]} rotation={[p.lShX, 0, p.lShZ]}>
            <mesh geometry={geoms.jointSphere} material={materials.suit} scale={[1.15, 1.15, 1.15]} />
            <mesh
              position={[0, -0.155, 0]}
              geometry={geoms.upperArm}
              material={materials.suit}
              castShadow={castShadow}
            />
            <group position={[0, -0.31, 0]} rotation={[p.lElbX, 0, 0]}>
              <mesh geometry={geoms.jointSphere} material={materials.suit} scale={[0.85, 0.85, 0.85]} />
              <mesh
                position={[0, -0.145, 0]}
                geometry={geoms.forearm}
                material={materials.suit}
                castShadow={castShadow}
              />
              <mesh position={[0, -0.30, 0]} geometry={geoms.hand} material={materials.body} />
            </group>
          </group>

          <group position={[-0.215, 0.545, 0]} rotation={[p.rShX, 0, p.rShZ]}>
            <mesh geometry={geoms.jointSphere} material={materials.suit} scale={[1.15, 1.15, 1.15]} />
            <mesh
              position={[0, -0.155, 0]}
              geometry={geoms.upperArm}
              material={materials.suit}
              castShadow={castShadow}
            />
            <group position={[0, -0.31, 0]} rotation={[p.rElbX, 0, 0]}>
              <mesh geometry={geoms.jointSphere} material={materials.suit} scale={[0.85, 0.85, 0.85]} />
              <mesh
                position={[0, -0.145, 0]}
                geometry={geoms.forearm}
                material={materials.suit}
                castShadow={castShadow}
              />
              <mesh position={[0, -0.30, 0]} geometry={geoms.hand} material={materials.body} />
            </group>
          </group>
        </group>

        <group position={[0.095, -0.04, 0]} rotation={[p.lHipX, 0, 0]}>
          <mesh
            position={[0, -0.22, 0]}
            geometry={geoms.thigh}
            material={materials.suit}
            castShadow={castShadow}
          />
          <group position={[0, -0.44, 0]} rotation={[p.lKneeX, 0, 0]}>
            <mesh geometry={geoms.jointSphere} material={materials.suit} scale={[1.05, 1.05, 1.05]} />
            <mesh
              position={[0, -0.215, 0]}
              geometry={geoms.calf}
              material={materials.suit}
              castShadow={castShadow}
            />
            <group position={[0, -0.43, 0]} rotation={[p.lAnkleX, 0, 0]}>
              <mesh position={[0, -0.015, 0.05]} geometry={geoms.shoe} material={materials.suit} castShadow={castShadow} />
            </group>
          </group>
        </group>

        <group position={[-0.095, -0.04, 0]} rotation={[p.rHipX, 0, 0]}>
          <mesh
            position={[0, -0.22, 0]}
            geometry={geoms.thigh}
            material={materials.suit}
            castShadow={castShadow}
          />
          <group position={[0, -0.44, 0]} rotation={[p.rKneeX, 0, 0]}>
            <mesh geometry={geoms.jointSphere} material={materials.suit} scale={[1.05, 1.05, 1.05]} />
            <mesh
              position={[0, -0.215, 0]}
              geometry={geoms.calf}
              material={materials.suit}
              castShadow={castShadow}
            />
            <group position={[0, -0.43, 0]} rotation={[p.rAnkleX, 0, 0]}>
              <mesh position={[0, -0.015, 0.05]} geometry={geoms.shoe} material={materials.suit} castShadow={castShadow} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
