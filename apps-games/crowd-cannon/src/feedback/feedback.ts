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
}

/** Sounds that can fire many times a second are limited to one per this many milliseconds. */
const MIN_GAP_MS: Partial<Record<FeedbackEvent, number>> = {
  pop: 70,
  gate: 90,
  thud: 110,
  leak: 150,
  quake: 200,
};

/**
 * The one place that turns a game event into sound and touch. Screens emit events; they never call
 * audio or haptics themselves.
 */
export const createFeedback = (deps: FeedbackDeps): Feedback => {
  const now = deps.now ?? (() => performance.now());
  const last = new Map<FeedbackEvent, number>();
  return {
    emit(event) {
      const gap = MIN_GAP_MS[event];
      if (gap !== undefined) {
        const at = now();
        if (at - (last.get(event) ?? -1e9) < gap) return;
        last.set(event, at);
      }
      const { audio, haptics } = deps;
      audio.play(event);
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
