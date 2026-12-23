import React, { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { CameraConfigSchema } from "../../schema/episodeSchema";
import { z } from "zod";
import { applyEasing, clamp, lerp } from "../math";

type CameraConfig = z.infer<typeof CameraConfigSchema>;

interface Props {
  config: CameraConfig;
}

export const CameraDirector: React.FC<Props> = ({ config }) => {
  const frame = useCurrentFrame();
  const { camera } = useThree();

  useLayoutEffect(() => {
    const kfs = config.keyframes;
    let pos: [number, number, number] = kfs[0].position;
    let target: [number, number, number] = kfs[0].target;
    let fov = kfs[0].fov;

    if (frame >= kfs[kfs.length - 1].frame) {
      const last = kfs[kfs.length - 1];
      pos = last.position;
      target = last.target;
      fov = last.fov;
    } else {
      for (let i = 1; i < kfs.length; i++) {
        const a = kfs[i - 1];
        const b = kfs[i];
        if (frame <= b.frame) {
          const span = Math.max(1, b.frame - a.frame);
          const t = applyEasing(clamp((frame - a.frame) / span, 0, 1), b.easing);
          pos = [
            lerp(a.position[0], b.position[0], t),
            lerp(a.position[1], b.position[1], t),
            lerp(a.position[2], b.position[2], t),
          ];
          target = [
            lerp(a.target[0], b.target[0], t),
            lerp(a.target[1], b.target[1], t),
            lerp(a.target[2], b.target[2], t),
          ];
          fov = lerp(a.fov, b.fov, t);
          break;
        }
      }
    }

    let sx = 0;
    let sy = 0;
    for (const evt of config.shakeEvents) {
      if (frame >= evt.startFrame && frame < evt.startFrame + evt.durationFrames) {
        const dt = frame - evt.startFrame;
        const decay = Math.exp(-dt * 0.14);
        sx += Math.sin(dt * 1.9) * evt.intensity * decay;
        sy += Math.cos(dt * 2.5) * evt.intensity * 0.7 * decay;
      }
    }

    camera.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
    camera.lookAt(target[0], target[1], target[2]);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, [camera, config, frame]);

  return null;
};
