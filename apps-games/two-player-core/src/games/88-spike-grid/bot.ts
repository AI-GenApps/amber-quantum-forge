import type { Rng } from "@web-games/kit";
import { createReactorBot, type ReactionLevel } from "../../bot/reactor";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { hasTile } from "./floor";
import { chooseHop, settled, threat } from "./tactics";
import type { HopAction, SpikeView } from "./types";

/** Reaction after a telegraph appears: about 0.35 s, 0.2 s and 0.1 s (never under the adapter's 8 steps). */
export const SPIKE_LEVELS: LevelTable<ReactionLevel> = {
  1: { meanTicks: 21, spreadTicks: 8, lapse: 0.1 },
  2: { meanTicks: 12, spreadTicks: 4, lapse: 0.03 },
  3: { meanTicks: 8, spreadTicks: 2, lapse: 0 },
};

/** Hard looks for better cover only this often (steps) when nothing threatens it. */
const IDLE_EVERY = 6;

const hop = (dir: ReturnType<typeof chooseHop>): HopAction | null =>
  dir === null ? null : { type: "hop", dir };

/**
 * Scripted reactor for Spike Grid. The cue is a telegraph that covers the bot's tile; after the
 * level's reaction time it hops toward a safe tile. Medium and hard keep planning (a second hop is
 * queued while the first is in flight) and hard waits behind a stone when nothing threatens it.
 * It reads only its own view and sends the same `hop` swipes as a player. Each seat needs its own
 * instance; the runner resets it every round.
 */
export const createSpikeBot = (): Bot<SpikeView, HopAction | null> => {
  let level: BotLevel = 2;
  let answered: number | null = null;
  const reactor = createReactorBot<SpikeView, HopAction | null>({
    levels: SPIKE_LEVELS,
    cue: (view) => {
      const id = threat(view);
      return id === null ? null : String(id);
    },
    tick: (view) => view.tick,
    respond: (view, rng) => {
      answered = threat(view);
      return view.own.queued === null ? hop(chooseHop(view, level, rng)) : null;
    },
  });
  return {
    reset() {
      reactor.reset?.();
      answered = null;
    },
    pick(view: SpikeView, rng: Rng, chosen: BotLevel): HopAction | null {
      level = chosen;
      const first = reactor.pick(view, rng, chosen);
      if (first !== null) return first;
      const id = threat(view);
      if (id === null) {
        answered = null;
        return chosen === 3 && view.own.hop === null && view.tick % IDLE_EVERY === 0
          ? hop(chooseHop(view, chosen, rng))
          : null;
      }
      if (chosen === 1 || answered !== id || view.own.queued !== null) return null;
      // Reacted already: keep planning. Hop again when standing, queue one when the landing is unsafe.
      const unsafeLanding =
        view.own.hop === null || view.waves.some((w) => hasTile(w.danger, settled(view)));
      return unsafeLanding ? hop(chooseHop(view, chosen, rng)) : null;
    },
  };
};
