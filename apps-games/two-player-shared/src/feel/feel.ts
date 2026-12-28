import type { AudioManager, Haptics, Rng } from "@web-games/kit";
import type { Seat, SplitZones } from "@web-games/two-player-core";
import { seatToScreen } from "@web-games/two-player-core";
import { PALETTE } from "../theme";
import { type BurstSpec, createParticleSystem, type ParticleSystem } from "./particles";
import type { SfxId } from "./sfx";
import { createShake, type Shake } from "./shake";

export const FEEL_EVENTS = [
  "tap",
  "score",
  "hit",
  "miss",
  "win",
  "lose",
  "countdown",
  "go",
  "handoff",
] as const;
export type FeelEvent = (typeof FEEL_EVENTS)[number];

/** Where an event happened: a point in a seat's own frame, or a point on the screen. */
export type FeelAt =
  | { readonly seat: Seat; readonly x: number; readonly y: number }
  | { readonly screen: { readonly x: number; readonly y: number } };

type HapticPlan =
  | { readonly impact: "light" | "medium" | "heavy" }
  | { readonly notify: "success" | "warning" | "error" }
  | { readonly selection: true };

export interface FeelProfile {
  readonly sfx: SfxId;
  readonly haptic?: HapticPlan;
  readonly burst?: BurstSpec;
  /** Screen shake strength, 0 to 1. */
  readonly shake?: number;
}

const SPARK = [PALETTE.butter, PALETTE.coral, PALETTE.teal, PALETTE.paper];

export const FEEL_PROFILES: Readonly<Record<FeelEvent, FeelProfile>> = {
  tap: {
    sfx: "tap",
    haptic: { impact: "light" },
    burst: { count: 5, colors: SPARK, speed: [40, 120], lifeMs: [220, 380], size: [2, 4] },
  },
  score: {
    sfx: "score",
    haptic: { impact: "medium" },
    burst: {
      count: 14,
      colors: SPARK,
      speed: [80, 240],
      lifeMs: [380, 700],
      size: [3, 6],
      gravity: 220,
    },
  },
  hit: {
    sfx: "hit",
    haptic: { impact: "heavy" },
    burst: {
      count: 12,
      colors: [PALETTE.coral, PALETTE.butter],
      speed: [120, 300],
      lifeMs: [260, 480],
      size: [3, 6],
      shape: "square",
    },
    shake: 0.45,
  },
  miss: { sfx: "miss", haptic: { notify: "warning" } },
  win: {
    sfx: "win",
    haptic: { notify: "success" },
    burst: {
      count: 40,
      colors: SPARK,
      speed: [120, 380],
      lifeMs: [700, 1300],
      size: [3, 7],
      gravity: 260,
      shape: "square",
    },
  },
  lose: { sfx: "lose", haptic: { notify: "error" }, shake: 0.25 },
  countdown: { sfx: "tick", haptic: { selection: true } },
  go: { sfx: "go", haptic: { impact: "medium" } },
  handoff: { sfx: "handoff", haptic: { impact: "light" } },
};

export interface FeelSettings {
  sound: boolean;
  haptics: boolean;
  reducedMotion: boolean;
}

export interface Feel {
  /** Plays the sound, buzz, particles and shake for an event, each only if its setting allows. */
  emit(event: FeelEvent, at?: FeelAt): void;
  readonly particles: ParticleSystem;
  readonly shake: Shake;
  /** The current split-screen geometry, so seat-frame points can be placed on screen. */
  setLayout(zones: SplitZones | null): void;
}

export interface FeelDeps {
  audio: Pick<AudioManager, "play">;
  haptics: Pick<Haptics, "impact" | "notify" | "selection">;
  /** Read on every event so a change in settings takes effect at once. */
  settings: () => FeelSettings;
  rng: Rng;
}

export const createFeel = (deps: FeelDeps): Feel => {
  const particles = createParticleSystem();
  const shake = createShake();
  let zones: SplitZones | null = null;

  const place = (at: FeelAt | undefined): { x: number; y: number } => {
    if (at && "screen" in at) return at.screen;
    if (at && zones) return seatToScreen(at.seat, zones, at);
    if (zones) return { x: zones.strip.width / 2, y: zones.strip.y + zones.strip.height / 2 };
    return { x: 0, y: 0 };
  };

  return {
    particles,
    shake,
    setLayout(next) {
      zones = next;
    },
    emit(event, at) {
      const profile = FEEL_PROFILES[event];
      const settings = deps.settings();
      if (settings.sound) deps.audio.play(profile.sfx);
      if (settings.haptics && profile.haptic) {
        const plan = profile.haptic;
        if ("impact" in plan) deps.haptics.impact(plan.impact);
        else if ("notify" in plan) deps.haptics.notify(plan.notify);
        else deps.haptics.selection();
      }
      if (settings.reducedMotion) return;
      if (profile.burst) {
        const point = place(at);
        particles.emit(profile.burst, point.x, point.y, deps.rng);
      }
      if (profile.shake) shake.kick(profile.shake);
    },
  };
};
