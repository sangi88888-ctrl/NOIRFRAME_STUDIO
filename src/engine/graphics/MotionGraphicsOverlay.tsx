import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EpisodeConfig } from "../../schema/episodeSchema";
import { smoothstep } from "../math";

interface Props {
  config: EpisodeConfig;
}

export const MotionGraphicsOverlay: React.FC<Props> = ({ config }) => {
  const frame = useCurrentFrame();

  const cutFrame = config.cutToBlackFrame ?? config.durationInFrames;
  const isCutBlack = frame >= cutFrame;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}>
      {!isCutBlack && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 42%, rgba(0,0,0,${config.effects.vignette}) 100%)`,
          }}
        />
      )}

      {!isCutBlack && (
        <>
          <div style={{ position: "absolute", top: 64, left: 48, width: 32, height: 32, borderTop: "2px solid rgba(255,255,255,0.28)", borderLeft: "2px solid rgba(255,255,255,0.28)" }} />
          <div style={{ position: "absolute", top: 64, right: 48, width: 32, height: 32, borderTop: "2px solid rgba(255,255,255,0.28)", borderRight: "2px solid rgba(255,255,255,0.28)" }} />
          <div style={{ position: "absolute", bottom: 64, left: 48, width: 32, height: 32, borderBottom: "2px solid rgba(255,255,255,0.28)", borderLeft: "2px solid rgba(255,255,255,0.28)" }} />
          <div style={{ position: "absolute", bottom: 64, right: 48, width: 32, height: 32, borderBottom: "2px solid rgba(255,255,255,0.28)", borderRight: "2px solid rgba(255,255,255,0.28)" }} />
        </>
      )}

      {isCutBlack && (
        <AbsoluteFill style={{ backgroundColor: "#000000" }} />
      )}

      {config.graphics.map((evt) => {
        if (frame < evt.startFrame || frame > evt.endFrame) return null;
        const fadeIn = smoothstep(evt.startFrame, evt.startFrame + 10, frame);
        const fadeOut =
          evt.type === "endTitle"
            ? 1
            : 1 - smoothstep(evt.endFrame - 10, evt.endFrame, frame);
        const opacity = Math.min(fadeIn, fadeOut);
        const yOffset = (1 - fadeIn) * 14;

        if (evt.type === "dayCounter") {
          return (
            <div
              key={evt.id}
              style={{
                position: "absolute",
                top: 145,
                left: 0,
                right: 0,
                textAlign: "center",
                opacity,
                transform: `translateY(${yOffset}px)`,
              }}
            >
              <div
                style={{
                  fontSize: 88,
                  fontWeight: 900,
                  letterSpacing: "0.18em",
                  color: "#f4f7fc",
                  textShadow: "0 4px 28px rgba(105,166,255,0.35)",
                }}
              >
                {evt.primaryText}
              </div>
              {evt.secondaryText && (
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 22,
                    fontWeight: 600,
                    letterSpacing: "0.34em",
                    color: "rgba(255,176,102,0.88)",
                  }}
                >
                  {evt.secondaryText}
                </div>
              )}
            </div>
          );
        }

        if (evt.type === "locationLabel" || evt.type === "timestamp") {
          return (
            <div
              key={evt.id}
              style={{
                position: "absolute",
                bottom: 118,
                left: 64,
                opacity,
                transform: `translateY(${yOffset}px)`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  fontSize: 21,
                  fontWeight: 700,
                  letterSpacing: "0.24em",
                  color: "rgba(235,242,255,0.88)",
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: "#ff9b42",
                    boxShadow: "0 0 10px #ff9b42",
                  }}
                />
                {evt.primaryText}
              </div>
              {evt.secondaryText && (
                <div
                  style={{
                    marginTop: 5,
                    marginLeft: 20,
                    fontSize: 16,
                    fontWeight: 500,
                    letterSpacing: "0.2em",
                    color: "rgba(165,180,205,0.68)",
                  }}
                >
                  {evt.secondaryText}
                </div>
              )}
            </div>
          );
        }

        if (evt.type === "endTitle") {
          return (
            <AbsoluteFill
              key={evt.id}
              style={{
                justifyContent: "center",
                alignItems: "center",
                opacity,
              }}
            >
              <div
                style={{
                  fontSize: 74,
                  fontWeight: 900,
                  letterSpacing: "0.22em",
                  color: "#ffffff",
                  textShadow: "0 0 36px rgba(255,155,66,0.4)",
                  textAlign: "center",
                  padding: "0 40px",
                }}
              >
                {evt.primaryText}
              </div>
              {evt.secondaryText && (
                <div
                  style={{
                    marginTop: 18,
                    fontSize: 22,
                    fontWeight: 600,
                    letterSpacing: "0.35em",
                    color: "rgba(255,95,85,0.92)",
                  }}
                >
                  {evt.secondaryText}
                </div>
              )}
            </AbsoluteFill>
          );
        }

        return null;
      })}
    </AbsoluteFill>
  );
};
