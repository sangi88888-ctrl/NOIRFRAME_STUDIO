import React from "react";
import { Composition } from "remotion";
import { NoirFrameEpisode } from "./compositions/NoirFrameEpisode";
import { THE_LAST_ROOM_EPISODE } from "./episodes/theLastRoom";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TheLastRoom"
        component={NoirFrameEpisode}
        durationInFrames={THE_LAST_ROOM_EPISODE.durationInFrames}
        fps={THE_LAST_ROOM_EPISODE.fps}
        width={1080}
        height={1920}
        defaultProps={{ episode: THE_LAST_ROOM_EPISODE }}
      />
      <Composition
        id="TheLastRoom720p"
        component={NoirFrameEpisode}
        durationInFrames={THE_LAST_ROOM_EPISODE.durationInFrames}
        fps={THE_LAST_ROOM_EPISODE.fps}
        width={720}
        height={1280}
        defaultProps={{
          episode: { ...THE_LAST_ROOM_EPISODE, qualityPreset: "medium" as const },
        }}
      />
      <Composition
        id="TheLastRoomPreview"
        component={NoirFrameEpisode}
        durationInFrames={THE_LAST_ROOM_EPISODE.durationInFrames}
        fps={THE_LAST_ROOM_EPISODE.fps}
        width={480}
        height={854}
        defaultProps={{
          episode: { ...THE_LAST_ROOM_EPISODE, qualityPreset: "low" as const },
        }}
      />
    </>
  );
};
