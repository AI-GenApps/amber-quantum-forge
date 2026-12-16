import {
  type Battle,
  BELL,
  EV_CHAMPION,
  EV_ENEMY_DIED,
  EV_GATE,
  EV_LEAK,
  EV_QUAKE,
  EV_TOWER_HIT,
  GOLEM,
} from "@web-games/crowd-cannon-core";
import type { AudioManager, Haptics } from "@web-games/kit";
import { SOUND_IDS, type SoundId, synthUrl } from "../audio/synth";

export type FeedbackEvent =
  | "button"
  | "gate"
  | "pop"
  | "thud"
  | "leak"
  | "ready"
  | "champion"
  | "quake"
  | "swap"
  | "coin"
  | "buy"
  | "error"
  | "win"
  | "lose";

export interface Feedback {
  emit(event: FeedbackEvent): void;
  /** Starts (or stops) the music loop. */
  music(on: boolean): void;
  /** Loads every sound; safe to call without audio. */
  preload(): Promise<void>;
}

export interface FeedbackDeps {
  readonly audio: Pick<AudioManager, "play" | "load" | "playMusic" | "stopMusic">;
  readonly haptics: Pick<Haptics, "impact" | "notify">;
  readonly now?: () => number;
  /** Source of the small pitch and volume differences; tests pass a fixed one. */
  readonly random?: () => number;
}

/** Sounds that can fire many times a second are limited to one per this many milliseconds. */
const MIN_GAP_MS: Partial<Record<FeedbackEvent, number>> = {
  pop: 90,
  gate: 140,
  thud: 150,
  leak: 150,
  quake: 200,
};

/**
 * Voice limit: at most this many of a sound in any `WINDOW_MS`. Past it the extra ones are dropped, so a
 * crowded fight is a texture rather than a stream of identical pulses.
 */
const WINDOW_MS = 600;
const MAX_IN_WINDOW: Partial<Record<FeedbackEvent, number>> = { pop: 4, gate: 3, thud: 3 };

interface Variation {
  /** Playback-rate range; the lowest and highest differ by about a whole tone. */
  readonly rate: readonly [number, number];
  /** Volume range (a fraction of the sound's own level). */
  readonly volume: readonly [number, number];
  /** Rates a repeating sound walks through, so a run of gates sounds like a phrase, not one note. */
  readonly steps?: readonly number[];
}

/** A pentatonic walk (-5, -3, -1, +2, +4 semitones around the bell) in playback rates. */
const PENTATONIC = [0.75, 0.84, 0.94, 1.12, 1.26] as const;

const VARIATION: Partial<Record<FeedbackEvent, Variation>> = {
  pop: { rate: [0.82, 1.22], volume: [0.65, 1] },
  gate: { rate: [0.97, 1.03], volume: [0.7, 1], steps: PENTATONIC },
  thud: { rate: [0.88, 1.1], volume: [0.7, 1] },
  leak: { rate: [0.92, 1.08], volume: [0.85, 1] },
  quake: { rate: [0.9, 1.1], volume: [0.85, 1] },
};

/**
 * The one place that turns a game event into sound and touch. Screens emit events; they never call
 * audio or haptics themselves. Frequent combat sounds are limited and slightly varied (pitch, level,
 * a stepping scale for gates) so a long battle does not repeat one tone.
 */
export const createFeedback = (deps: FeedbackDeps): Feedback => {
  const now = deps.now ?? (() => performance.now());
  const random = deps.random ?? Math.random;
  const last = new Map<FeedbackEvent, number>();
  const recent = new Map<FeedbackEvent, number[]>();
  const walk = new Map<FeedbackEvent, number>();
  const between = (range: readonly [number, number]): number =>
    range[0] + (range[1] - range[0]) * random();
  /** Rate and volume for this play, or null when the sound's voice limit is reached. */
  const shape = (event: FeedbackEvent, at: number): { rate: number; volume: number } | null => {
    const variation = VARIATION[event];
    if (variation === undefined) return { rate: 1, volume: 1 };
    const limit = MAX_IN_WINDOW[event];
    const times = (recent.get(event) ?? []).filter((time) => at - time < WINDOW_MS);
    if (limit !== undefined && times.length >= limit) {
      recent.set(event, times);
      return null;
    }
    times.push(at);
    recent.set(event, times);
    let rate = between(variation.rate);
    if (variation.steps !== undefined) {
      const index = (walk.get(event) ?? Math.floor(random() * variation.steps.length)) + 1;
      walk.set(event, index);
      rate *= variation.steps[index % variation.steps.length] ?? 1;
    }
    // The busier the moment, the softer each repeat.
    const crowd = Math.max(0.55, 1 - 0.12 * (times.length - 1));
    return { rate, volume: between(variation.volume) * crowd };
  };
  return {
    emit(event) {
      const at = now();
      const gap = MIN_GAP_MS[event];
      if (gap !== undefined) {
        if (at - (last.get(event) ?? -1e9) < gap) return;
        last.set(event, at);
      }
      const { audio, haptics } = deps;
      const shaped = shape(event, at);
      if (shaped === null) return;
      audio.play(event, shaped);
      switch (event) {
        case "leak":
          haptics.impact("heavy");
          break;
        case "champion":
        case "quake":
          haptics.impact("medium");
          break;
        case "win":
          haptics.notify("success");
          break;
        case "lose":
          haptics.notify("warning");
          break;
        case "error":
          haptics.notify("error");
          break;
        case "ready":
        case "buy":
        case "swap":
          haptics.impact("light");
          break;
        default:
          break;
      }
    },
    music(on) {
      if (on) deps.audio.playMusic("pad", { fadeMs: 1200 });
      else deps.audio.stopMusic({ fadeMs: 600 });
    },
    async preload() {
      await Promise.all(SOUND_IDS.map((id: SoundId) => deps.audio.load(id, synthUrl(id))));
    },
  };
};

/** The sounds one tick of battle events asks for, each at most once (`champion` only on release). */
export const soundsOfEvents = (events: readonly number[], battle: Battle): FeedbackEvent[] => {
  const out = new Set<FeedbackEvent>();
  for (let k = 0; k + 3 < events.length; k += 4) {
    switch (events[k]) {
      case EV_ENEMY_DIED:
        out.add("pop");
        break;
      case EV_GATE:
        out.add("gate");
        break;
      case EV_TOWER_HIT:
        out.add("thud");
        break;
      case EV_LEAK:
        out.add("leak");
        break;
      case EV_QUAKE:
        out.add("quake");
        break;
      case EV_CHAMPION:
        if (battle.chT <= 1) out.add("champion");
        else if (battle.chKind === GOLEM || battle.chKind === BELL) out.add("quake");
        else out.add("thud");
        break;
      default:
        break;
    }
  }
  return [...out];
};
