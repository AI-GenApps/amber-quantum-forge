import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel, LevelTable } from "../../bot/types";
import { otherSeat, type Seat } from "../../match/seats";
import { applySingle, boardKey } from "./board";
import { evaluate, ROLLS } from "./evaluate";
import { createTurnSolver, diceToPlay, type TurnPlan, without } from "./turns";
import type { BackgammonAction, BackgammonMove, BackgammonView, Board } from "./types";

/** Steps the bot waits before each action (0.8, 0.6 and 0.45 s at 60 steps a second). */
export const BACKGAMMON_THINK_TICKS: LevelTable<number> = { 1: 48, 2: 36, 3: 27 };

/** Easy plays a random whole turn this often instead of a tactical one. */
export const EASY_RANDOM_CHANCE = 0.3;
/** Medium plays its second best turn this often. */
export const MEDIUM_SECOND_BEST_CHANCE = 0.1;
/** Hard re-scores this many of the best turns by looking at the rival's replies. */
export const HARD_CANDIDATES = 12;
/** Rival replies scored per decision at hard; the search stops refining when the budget is spent. */
export const HARD_NODE_BUDGET = 5000;

/** What a plan gains tactically: hits, checkers entered from the bar and checkers borne off. */
const tacticalGain = (before: Board, plan: TurnPlan, seat: Seat): number => {
  const rival = otherSeat(seat);
  const hits = plan.board.bar[rival] - before.bar[rival];
  const entered = before.bar[seat] - plan.board.bar[seat];
  const borne = plan.board.off[seat] - before.off[seat];
  return hits + entered + 3 * borne;
};

const ranked = (plans: readonly TurnPlan[], seat: Seat): { plan: TurnPlan; value: number }[] =>
  plans
    .map((plan) => ({ plan, value: evaluate(plan.board, seat) }))
    .sort((a, b) => b.value - a.value);

/** Value of a plan after the rival's average best reply over the 21 distinct rolls. */
const expectimax = (plan: TurnPlan, seat: Seat, budget: { left: number }): number => {
  const rival = otherSeat(seat);
  const solver = createTurnSolver(rival);
  let total = 0;
  for (const { dice, weight } of ROLLS) {
    const replies = solver.plans(plan.board, diceToPlay(dice[0], dice[1]));
    let worst = Number.POSITIVE_INFINITY;
    for (const reply of replies) {
      worst = Math.min(worst, evaluate(reply.board, seat));
      budget.left -= 1;
    }
    total += weight * worst;
  }
  return total / 36;
};

const pickHard = (plans: readonly TurnPlan[], seat: Seat, rng: Rng): TurnPlan => {
  const budget = { left: HARD_NODE_BUDGET };
  const scored: { plan: TurnPlan; value: number }[] = [];
  // Best static turns first; the search stops refining once the budget is spent (after at least one).
  for (const { plan } of ranked(plans, seat).slice(0, HARD_CANDIDATES)) {
    if (scored.length > 0 && budget.left <= 0) break;
    scored.push({ plan, value: expectimax(plan, seat, budget) });
  }
  const best = Math.max(...scored.map((s) => s.value));
  return rng.pick(scored.filter((s) => s.value >= best - 1e-9)).plan;
};

const pickPlan = (
  plans: readonly TurnPlan[],
  view: BackgammonView,
  rng: Rng,
  level: BotLevel,
): TurnPlan => {
  if (level === 3) return pickHard(plans, view.you, rng);
  if (level === 2) {
    const order = ranked(plans, view.you);
    const second = order.length > 1 && rng.chance(MEDIUM_SECOND_BEST_CHANCE);
    return (second ? order[1] : order[0])?.plan ?? (plans[0] as TurnPlan);
  }
  if (rng.chance(EASY_RANDOM_CHANCE)) return rng.pick(plans);
  const gains = plans.map((plan) => tacticalGain(view, plan, view.you));
  const best = Math.max(...gains);
  const pool = best > 0 ? plans.filter((_, i) => gains[i] === best) : plans;
  return rng.pick(pool);
};

/**
 * Bot class H. Reads only its view. Rolls when it is time to roll; once the dice are shown it lists
 * every whole turn the rules allow, picks one by level and plays it one move per call, re-planning
 * if the position is not the one it expected. Easy prefers hits, entries and bearing off and plays a
 * random turn 3 times in 10; medium scores the resulting positions and plays its second best 1 time
 * in 10; hard re-scores the 12 best turns against all 21 rival rolls and never plays at random.
 */
const stateKey = (board: Board, remaining: readonly number[]): string =>
  `${boardKey(board)}#${remaining.join("")}`;

/**
 * Bot class H. Reads only its view. Rolls when it is time to roll; once the dice are shown it lists
 * every whole turn the rules allow, picks one by level and plays it one move per call, re-planning
 * if the position is not the one it expected. Easy prefers hits, entries and bearing off and plays a
 * random turn 3 times in 10; medium scores the resulting positions and plays its second best 1 time
 * in 10; hard re-scores the 12 best turns against all 21 rival rolls and never plays at random.
 */
export const createBackgammonBot = (): Bot<BackgammonView, BackgammonAction | null> => {
  let expected: { seat: Seat; key: string; queue: readonly BackgammonMove[] } | null = null;

  /** Returns the next move of the queue and remembers the position it should lead to. */
  const play = (view: BackgammonView, queue: readonly BackgammonMove[]): BackgammonAction => {
    const [move, ...rest] = queue as [BackgammonMove, ...BackgammonMove[]];
    const board = applySingle(view, view.you, move);
    expected = {
      seat: view.you,
      key: stateKey(board, without(view.remaining, move.die)),
      queue: rest,
    };
    return { type: "move", from: move.from, die: move.die };
  };

  return {
    reset() {
      expected = null;
    },
    pick(view, rng, level) {
      if (view.phase === "over" || view.turn !== view.you) return null;
      if (view.phase === "roll") return { type: "roll" };
      const current = expected;
      if (
        current &&
        current.seat === view.you &&
        current.queue.length > 0 &&
        current.key === stateKey(view, view.remaining)
      ) {
        return play(view, current.queue);
      }
      const plans = createTurnSolver(view.you).plans(view, view.remaining);
      return play(view, pickPlan(plans, view, rng, level).moves);
    },
  };
};

export const backgammonBot = createBackgammonBot();
