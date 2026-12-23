import { z } from "zod";

export const LightingPresetSchema = z.enum([
  "MYSTERY_NIGHT",
  "COLD_FOREST",
  "INDUSTRIAL_DARK",
  "WARM_INTERIOR",
  "STORM_LIGHTING",
  "FINAL_REVEAL",
]);

export const EnvironmentTypeSchema = z.enum([
  "DARK_CITY",
  "FOREST",
  "ABANDONED_BUILDING",
  "INDUSTRIAL_FACILITY",
  "ROOFTOP",
  "EMPTY_ROOM",
  "UNDERGROUND_CORRIDOR",
  "MYSTERIOUS_LABORATORY",
  "OPEN_LANDSCAPE",
]);

export const AnimationStateSchema = z.enum([
  "idle",
  "walk",
  "run",
  "turn",
  "look_around",
  "sit",
  "fall",
  "reach",
  "point",
  "hold",
  "react",
]);

export const CameraEasingSchema = z.enum([
  "linear",
  "easeInOutCubic",
  "easeOutCubic",
  "easeInCubic",
  "easeInOutSine",
]);

export const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);

export const CharacterKeyframeSchema = z.object({
  frame: z.number().int().min(0),
  state: AnimationStateSchema,
  position: Vec3Schema,
  rotationY: z.number(),
  headYaw: z.number().optional().default(0),
  headPitch: z.number().optional().default(0),
});

export const CharacterConfigSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["protagonist", "observer", "architect", "drifter"]),
  height: z.number().min(1.4).max(2.3).default(1.82),
  bodyColor: z.string().default("#d6dce6"),
  suitColor: z.string().default("#161c26"),
  rimColor: z.string().default("#69a6ff"),
  accentColor: z.string().optional(),
  appearAtFrame: z.number().int().min(0).default(0),
  keyframes: z.array(CharacterKeyframeSchema).min(1),
});

export const CameraKeyframeSchema = z.object({
  frame: z.number().int().min(0),
  position: Vec3Schema,
  target: Vec3Schema,
  fov: z.number().min(20).max(85).default(38),
  easing: CameraEasingSchema.default("easeInOutCubic"),
});

export const CameraConfigSchema = z.object({
  keyframes: z.array(CameraKeyframeSchema).min(1),
  shakeEvents: z
    .array(
      z.object({
        startFrame: z.number().int().min(0),
        durationFrames: z.number().int().min(1),
        intensity: z.number().min(0).max(0.5),
      }),
    )
    .default([]),
});

export const EffectsConfigSchema = z.object({
  rain: z.number().min(0).max(1).default(0),
  snow: z.number().min(0).max(1).default(0),
  dust: z.number().min(0).max(1).default(0.45),
  lightRays: z.boolean().default(true),
  fogDensity: z.number().min(0).max(0.15).default(0.032),
  filmGrain: z.number().min(0).max(0.25).default(0.06),
  vignette: z.number().min(0).max(1).default(0.72),
});

export const MotionGraphicEventSchema = z.object({
  id: z.string(),
  type: z.enum([
    "dayCounter",
    "chapterTitle",
    "locationLabel",
    "timestamp",
    "endTitle",
    "statCallout",
  ]),
  startFrame: z.number().int().min(0),
  endFrame: z.number().int().min(1),
  primaryText: z.string(),
  secondaryText: z.string().optional(),
  position: z.enum(["top", "center", "lowerThird", "topLeft"]).default("top"),
});

export const LightingEventSchema = z.object({
  type: z.enum(["distantLightOn", "megastructureReveal", "flicker"]),
  startFrame: z.number().int().min(0),
  durationFrames: z.number().int().min(1),
  intensity: z.number().min(0).max(10).default(1),
});

export const AudioConfigSchema = z.object({
  masterSrc: z.string().optional(),
  volume: z.number().min(0).max(1).default(0.95),
});

export const EpisodeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  fps: z.number().int().min(24).max(60).default(30),
  durationInFrames: z.number().int().min(30),
  width: z.number().int().min(360).default(1080),
  height: z.number().int().min(640).default(1920),
  qualityPreset: z.enum(["low", "medium", "high"]).default("medium"),
  environment: EnvironmentTypeSchema,
  lightingPreset: LightingPresetSchema,
  lightingEvents: z.array(LightingEventSchema).default([]),
  characters: z.array(CharacterConfigSchema).min(1),
  camera: CameraConfigSchema,
  effects: EffectsConfigSchema,
  graphics: z.array(MotionGraphicEventSchema).default([]),
  cutToBlackFrame: z.number().int().min(0).optional(),
  audio: AudioConfigSchema.default({ volume: 0.95 }),
  storyArc: z.object({
    hook: z.string(),
    centralMystery: z.string(),
    revelation: z.string(),
  }),
});

export type EpisodeConfig = z.infer<typeof EpisodeSchema>;
export type LightingPreset = z.infer<typeof LightingPresetSchema>;
export type EnvironmentType = z.infer<typeof EnvironmentTypeSchema>;
export type AnimationState = z.infer<typeof AnimationStateSchema>;
export type CharacterConfig = z.infer<typeof CharacterConfigSchema>;
export type CameraEasing = z.infer<typeof CameraEasingSchema>;
