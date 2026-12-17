import type { Rng } from "@web-games/kit";
import { createHeuristicBot, type HeuristicLevel } from "../../bot/heuristic";
import type { Bot, LevelTable } from "../../bot/types";
import { RAG_TUNING } from "./constants";
import { HOP_LOOK, type HopPlan, MAX_DELAY, makePlan, planPath } from "./plan";
import type { Mover, RagAction, RagView } from "./types";

export { RAG_TUNING } from "./constants";

type Choice = "wait" | 1 | -1;

const NOISE: LevelTable<HeuristicLevel> = {
  1: { noise: RAG_TUNING[1].noise, random: RAG_TUNING[1].random },
  2: { noise: RAG_TUNING[2].noise, random: RAG_TUNING[2].random },
  3: { noise: RAG_TUNING[3].noise, random: RAG_TUNING[3].random },
};

/** How much better than the best later hop a hop now must be to go; it keeps the earliest of equals. */
const EDGE = 0.05;
const FLOOR = 0.05;
/** An observation within this of the cached flight is the same flight (nothing hit the ball). */
const SAME = 0.8;

interface Seen {
  readonly tick: number;
  readonly ball: Mover;
}

const near = (a: Mover, b: Mover): boolean =>
  Math.hypot(a.x - b.x, a.y - b.y) < SAME && Math.hypot(a.vx - b.vx, a.vy - b.vy) < 2;

/**
 * Bot class M, a heuristic planner. It reads the ball a few steps late (the level's lag), flies it
 * forward with the core's own ball physics, and tries every hop (forward or back, now or up to 24
 * steps later) against that flight: where does the first part that meets the ball send it? It
 * hops when "now" is the best of those, so the leg or head meets the ball on its way to the
 * rival's end. The level sets the lag, how much it reads goals and the noise on its timing. It
 * acts only through `hop` and obeys the recovery.
 */
export const createRagBot = (): Bot<RagView, RagAction | null> => {
  let history: Seen[] = [];
  let flight: { readonly tick0: number; readonly path: readonly Mover[] } | null = null;
  let plan: HopPlan | null = null;
  let table: HopPlan["table"] = { "1": [], "-1": [] };
  let offset = 0;
  const picker = createHeuristicBot<RagView, Choice>(
    {
      candidates: () => ["wait", 1, -1],
      score: (_view, choice) => {
        if (choice === "wait") {
          const later = Math.max(
            0,
            ...[...table["1"].slice(offset + 1), ...table["-1"].slice(offset + 1)],
          );
          return Math.max(FLOOR, later - EDGE);
        }
        return (table[String(choice) as "1" | "-1"][offset] ?? 0) as number;
      },
    },
    NOISE,
  );
  const reset = (): void => {
    history = [];
    flight = null;
    plan = null;
  };
  return {
    reset,
    pick(view, rng: Rng, level) {
      const last = history[history.length - 1];
      if (last !== undefined && view.tick <= last.tick) reset();
      history.push({ tick: view.tick, ball: view.ball });
      if (history.length > 80) history.shift();
      if (view.result !== null || !view.me.canHop) {
        plan = null;
        return null;
      }
      const tune = RAG_TUNING[level];
      const seen = history.find((h) => h.tick >= view.tick - tune.lag) ?? (history[0] as Seen);
      const lag = view.tick - seen.tick;
      const idx = flight === null ? -1 : seen.tick - flight.tick0;
      const same =
        flight !== null &&
        idx >= 0 &&
        idx + lag + MAX_DELAY + HOP_LOOK < flight.path.length &&
        near(flight.path[idx] as Mover, seen.ball);
      let fresh = false;
      if (!same) {
        flight = { tick0: seen.tick, path: planPath(seen.ball, lag, rng) };
        fresh = true;
      }
      const from = seen.tick - (flight as NonNullable<typeof flight>).tick0 + lag;
      if (fresh || plan === null || view.tick - plan.t0 >= MAX_DELAY) {
        plan = makePlan(
          view.tick,
          view.me,
          (flight as NonNullable<typeof flight>).path,
          from,
          tune.readsGoals,
        );
      }
      table = plan.table;
      offset = view.tick - plan.t0;
      const choice = picker.pick(view, rng, level);
      if (choice === "wait") return null;
      const dir =
        tune.wrongWay > 0 && rng.chance(tune.wrongWay) ? ((0 - choice) as 1 | -1) : choice;
      return { type: "hop", dir };
    },
  };
};
