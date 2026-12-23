import React from "react";
import { useCurrentFrame } from "remotion";
import { EpisodeConfig, LightingPreset } from "../../schema/episodeSchema";
import { smoothstep } from "../math";

interface PresetValues {
  bg: string;
  fog: string;
  hemiSky: string;
  hemiGround: string;
  hemiInt: number;
  keyColor: string;
  keyInt: number;
  rimColor: string;
  rimInt: number;
  accentColor: string;
}

export const LIGHTING_PRESETS: Record<LightingPreset, PresetValues> = {
  MYSTERY_NIGHT: {
    bg: "#070b12",
    fog: "#0b1220",
    hemiSky: "#4c6fa8",
    hemiGround: "#10151d",
    hemiInt: 0.72,
    keyColor: "#a8c6ff",
    keyInt: 1.55,
    rimColor: "#ffb066",
    rimInt: 1.25,
    accentColor: "#ff9b42",
  },
  COLD_FOREST: {
    bg: "#050b0e",
    fog: "#0a171c",
    hemiSky: "#588799",
    hemiGround: "#0a1210",
    hemiInt: 0.65,
    keyColor: "#9de1ee",
    keyInt: 1.35,
    rimColor: "#80b8ff",
    rimInt: 1.1,
    accentColor: "#7dd4f5",
  },
  INDUSTRIAL_DARK: {
    bg: "#08080a",
    fog: "#121318",
    hemiSky: "#5a6270",
    hemiGround: "#181410",
    hemiInt: 0.58,
    keyColor: "#ffcf96",
    keyInt: 1.45,
    rimColor: "#6396ff",
    rimInt: 1.2,
    accentColor: "#ff8533",
  },
  WARM_INTERIOR: {
    bg: "#120c08",
    fog: "#1e140d",
    hemiSky: "#c49464",
    hemiGround: "#211610",
    hemiInt: 0.7,
    keyColor: "#ffd8a8",
    keyInt: 1.65,
    rimColor: "#759eff",
    rimInt: 0.85,
    accentColor: "#ffae52",
  },
  STORM_LIGHTING: {
    bg: "#06080f",
    fog: "#0d1322",
    hemiSky: "#4a5e82",
    hemiGround: "#0b0e14",
    hemiInt: 0.55,
    keyColor: "#b5d0ff",
    keyInt: 1.25,
    rimColor: "#66aaff",
    rimInt: 1.4,
    accentColor: "#e6f0ff",
  },
  FINAL_REVEAL: {
    bg: "#0c0a0d",
    fog: "#17111a",
    hemiSky: "#7a85b0",
    hemiGround: "#1f120e",
    hemiInt: 0.78,
    keyColor: "#ffbe73",
    keyInt: 1.75,
    rimColor: "#ff4d5a",
    rimInt: 1.5,
    accentColor: "#ff5c47",
  },
};

interface Props {
  config: EpisodeConfig;
}

export const LightingRig: React.FC<Props> = ({ config }) => {
  const frame = useCurrentFrame();
  const preset = LIGHTING_PRESETS[config.lightingPreset];

  const distantEvt = config.lightingEvents.find((e) => e.type === "distantLightOn");
  let distantGlow = 0;
  if (distantEvt && frame >= distantEvt.startFrame) {
    const dt = frame - distantEvt.startFrame;
    const flicker =
      dt < 8 ? (dt % 3 === 0 ? 0.95 : 0.22) : smoothstep(8, 22, dt);
    distantGlow = flicker * distantEvt.intensity;
  }

  return (
    <>
      <color attach="background" args={[preset.bg]} />
      <fogExp2 attach="fog" args={[preset.fog, config.effects.fogDensity]} />

      <hemisphereLight
        args={[preset.hemiSky, preset.hemiGround, preset.hemiInt]}
      />

      <directionalLight
        position={[4.5, 9.5, 6.0]}
        intensity={preset.keyInt}
        color={preset.keyColor}
        castShadow={config.qualityPreset !== "low"}
        shadow-mapSize-width={config.qualityPreset === "high" ? 2048 : 1024}
        shadow-mapSize-height={config.qualityPreset === "high" ? 2048 : 1024}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={10}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0005}
      />

      <directionalLight
        position={[-6, 4.5, -2]}
        intensity={0.58}
        color="#6a95d9"
      />

      <pointLight
        position={[0, 2.35, -13.2]}
        intensity={distantGlow * 28}
        distance={20}
        decay={1.5}
        color={preset.accentColor}
      />

      <pointLight
        position={[0, 4.6, -15.5]}
        intensity={18 + distantGlow * 14}
        distance={30}
        decay={1.6}
        color={distantGlow > 0.3 ? "#ff8844" : preset.rimColor}
      />

      <pointLight
        position={[0, 4.4, 2.5]}
        intensity={7.5}
        distance={14}
        decay={1.8}
        color="#8bb8ff"
      />
    </>
  );
};
