import type { Rng } from "@web-games/kit";
import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { GameOptions, InitContext, RoundOutcome } from "../../match/types";
import {
  BEAT_TICKS,
  BELL_GRACE_TICKS,
  BUILD_LIMIT_TICKS,
  HOLD_TICKS,
  MAX_PER_KIND,
  SPOT_COUNT,
  TOPPING_COUNT,
  type ToppingAction,
  type ToppingState,
  type ToppingView,
} from "./types";

/** Rounds 1 and 2 show 3 toppings, 0.9 s apart; rounds 3 to 5 show 4, 0.7 s apart. */
export const roundSettings = (round: number): { k: number; interval: number } =>
  round <= 2 ? { k: 3, interval: 54 } : { k: SPOT_COUNT, interval: 42 };

/** A pattern of `k` toppings with no kind more than twice. */
export const makePattern = (k: number, rng: Rng): number[] => {
  const used = Array.from({ length: TOPPING_COUNT }, () => 0);
  const pattern: number[] = [];
  while (pattern.length < k) {
    const open = used.map((n, id) => (n < MAX_PER_KIND ? id : -1)).filter((id) => id >= 0);
    const topping = rng.pick(open);
    used[topping] = (used[topping] as number) + 1;
    pattern.push(topping);
  }
  return pattern;
};

/**
 * The round number the pattern length follows: `context.round` (set by the match runner), then
 * `options.round` (tests and standalone runs). With neither (the bare harness), the round is drawn:
 * a four-topping round in three of five draws, as in a full match, so both lengths are still played.
 */
const usable = (round: unknown): round is number =>
  typeof round === "number" && Number.isInteger(round) && round >= 1;

const roundOf = (context: InitContext & { readonly round?: number }): number => {
  if (usable(context.round)) return context.round;
  const fromOptions = (context.options as GameOptions).round;
  if (usable(fromOptions)) return fromOptions;
  return context.rng.chance(0.6) ? 3 : 1;
};

export const initialState = (context: InitContext): ToppingState => {
  const { rng } = context;
  const { k, interval } = roundSettings(roundOf(context));
  const demoEnd = k * interval + HOLD_TICKS;
  const pattern = makePattern(k, rng);
  const tieBreak: Seat = rng.chance(0.5) ? "p1" : "p2";
  return {
    k,
    interval,
    pattern,
    tick: 0,
    phase: "demo",
    buildAt: demoEnd + BEAT_TICKS,
    pizza: { p1: [], p2: [] },
    bells: { p1: null, p2: null },
    bellOrder: [],
    tieBreak,
    correct: { p1: false, p2: false },
    winner: null,
  };
};

/** How many toppings of the pattern the demo has dropped at step `tick` (0 once the demo is over). */
export const droppedAt = (state: ToppingState, tick: number): number =>
  tick < state.buildAt - BEAT_TICKS ? Math.min(state.k, Math.floor(tick / state.interval) + 1) : 0;

export const actionError = (
  state: ToppingState,
  seat: Seat,
  action: ToppingAction,
): string | null => {
  if (state.phase === "over") return "the round is over";
  if (state.phase !== "build") return "the build phase has not opened";
  if (state.bells[seat] !== null) return "the bell has rung: the pizza is locked";
  const placed = state.pizza[seat].length;
  switch (action.type) {
    case "place":
      if (
        !Number.isInteger(action.topping) ||
        action.topping < 0 ||
        action.topping >= TOPPING_COUNT
      ) {
        return "that is not a topping of the tray";
      }
      return placed < state.k ? null : "every spot of the pattern is already filled";
    case "undo":
      return placed > 0 ? null : "nothing to take off";
    case "bell":
      return placed === state.k ? null : "fill every spot before ringing the bell";
    default:
      return "unknown action";
  }
};

export const isLegal = (state: ToppingState, seat: Seat, action: ToppingAction): boolean =>
  actionError(state, seat, action) === null;

const matches = (state: ToppingState, seat: Seat): boolean =>
  state.pizza[seat].length === state.k && state.pizza[seat].every((t, i) => t === state.pattern[i]);

/** Closes the round: right pizzas are those rung with the full pattern in order. */
const finish = (state: ToppingState): ToppingState => {
  const correct: PerSeat<boolean> = {
    p1: state.bells.p1 !== null && matches(state, "p1"),
    p2: state.bells.p2 !== null && matches(state, "p2"),
  };
  let winner: Seat | "draw" = "draw";
  if (correct.p1 && correct.p2) {
    const same = state.bells.p1 === state.bells.p2;
    winner = same ? state.tieBreak : (state.bellOrder[0] as Seat);
  } else if (correct.p1) winner = "p1";
  else if (correct.p2) winner = "p2";
  return { ...state, phase: "over", correct, winner };
};

export const apply = (state: ToppingState, seat: Seat, action: ToppingAction): ToppingState => {
  const error = actionError(state, seat, action);
  if (error !== null) throw new Error(`topping memory: ${error}`);
  if (action.type === "bell") {
    const next: ToppingState = {
      ...state,
      bells: { ...state.bells, [seat]: state.tick },
      bellOrder: [...state.bellOrder, seat],
    };
    return next.bellOrder.length === SEATS.length ? finish(next) : next;
  }
  const pizza =
    action.type === "place"
      ? [...state.pizza[seat], action.topping]
      : state.pizza[seat].slice(0, -1);
  return { ...state, pizza: { ...state.pizza, [seat]: pizza } };
};

const phaseAt = (state: ToppingState, tick: number): ToppingState["phase"] => {
  if (tick >= state.buildAt) return "build";
  return tick >= state.buildAt - BEAT_TICKS ? "beat" : "demo";
};

/** The step on which a running build phase closes by itself. */
const closesAt = (state: ToppingState): number => {
  const first = state.bellOrder[0];
  const limit = state.buildAt + BUILD_LIMIT_TICKS;
  return first === undefined
    ? limit
    : Math.min(limit, (state.bells[first] as number) + BELL_GRACE_TICKS);
};

export const step = (state: ToppingState): ToppingState => {
  if (state.phase === "over") return state;
  const tick = state.tick + 1;
  const phase = phaseAt(state, tick);
  const next: ToppingState = { ...state, tick, phase };
  return phase === "build" && tick >= closesAt(next) ? finish(next) : next;
};

export const outcome = (state: ToppingState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

/** In-round standing: toppings placed so far (visible to both seats). */
export const standing = (state: ToppingState): PerSeat<number> => ({
  p1: state.pizza.p1.length,
  p2: state.pizza.p2.length,
});

export const view = (state: ToppingState, seat: Seat): ToppingView => {
  const building = state.phase === "build";
  const dropped = state.phase === "demo" ? droppedAt(state, state.tick) : 0;
  return {
    you: seat,
    phase: state.phase,
    tick: state.tick,
    k: state.k,
    demo: state.phase === "demo" ? state.pattern.slice(0, dropped) : null,
    pizza: state.pizza[seat],
    rivalPlaced: state.pizza[otherSeat(seat)].length,
    bells: { p1: state.bells.p1 !== null, p2: state.bells.p2 !== null },
    buildTicks: building ? state.tick - state.buildAt : null,
    closeIn: building ? closesAt(state) - state.tick : null,
    result:
      state.phase === "over"
        ? { pattern: state.pattern, pizza: state.pizza, correct: state.correct }
        : null,
    winner: state.winner,
  };
};
