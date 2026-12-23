import React from "react";
import { AbsoluteFill, Audio, staticFile, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { EpisodeConfig } from "../schema/episodeSchema";
import { LightingRig } from "../engine/lighting/LightingRig";
import { EnvironmentStage } from "../engine/environments/EnvironmentStage";
import { FacelessHumanoid } from "../engine/character/FacelessHumanoid";
import { CameraDirector } from "../engine/camera/CameraDirector";
import { Atmosphere } from "../engine/effects/Atmosphere";
import { MotionGraphicsOverlay } from "../engine/graphics/MotionGraphicsOverlay";
import { THE_LAST_ROOM_EPISODE } from "../episodes/theLastRoom";

export type NoirFrameEpisodeProps = {
  episode?: EpisodeConfig;
};

export const NoirFrameEpisode: React.FC<NoirFrameEpisodeProps> = ({
  episode = THE_LAST_ROOM_EPISODE,
}) => {
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows={episode.qualityPreset !== "low"}
        camera={{ fov: 44, near: 0.1, far: 120, position: [0.35, 1.85, 5.2] }}
        gl={{
          antialias: episode.qualityPreset !== "low",
          powerPreference: "high-performance",
          preserveDrawingBuffer: true,
        }}
      >
        <CameraDirector config={episode.camera} />
        <LightingRig config={episode} />
        <EnvironmentStage config={episode} />
        {episode.characters.map((char) => (
          <FacelessHumanoid
            key={char.id}
            config={char}
            castShadow={episode.qualityPreset !== "low"}
          />
        ))}
        <Atmosphere config={episode} />
      </ThreeCanvas>

      <MotionGraphicsOverlay config={episode} />

      {episode.audio.masterSrc && (
        <Audio
          src={staticFile(episode.audio.masterSrc)}
          volume={episode.audio.volume}
        />
      )}
    </AbsoluteFill>
  );
};
