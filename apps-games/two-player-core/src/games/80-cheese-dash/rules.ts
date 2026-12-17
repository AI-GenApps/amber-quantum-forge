import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { placeCheese, touchesCheese } from "./cheese";
import {
  CHEESE_RESPAWN,
  CHEESE_STALE,
  CHEESE_TO_WIN,
  GUARD_STEPS,
  PAW_FIRST_AT,
} from "./constants";
import { startMouse, stepMouse } from "./mice";
import { advancePaws, applyPawHits, pawView } from "./paws";
import type { CheeseAction, CheeseState, CheeseView } from "./types";

export const initCheese = (context: InitContext): CheeseState => {
  const mice = { p1: startMouse("p1"), p2: startMouse("p2") };
  const cheeseSeed = context.rng.int(0x7fffffff);
  const pawSeed = context.rng.int(0x7fffffff);
  const spot = placeCheese(cheeseSeed, 0, mice);
  return {
    tick: 0,
    mice,
    cheese: spot,
    cheeseAt: 0,
    cheeseStale: CHEESE_STALE,
    cheeseIndex: 1,
    paws: [],
    pawIndex: 0,
    nextPawAt: PAW_FIRST_AT,
    pawSeed,
    cheeseSeed,
    scores: { p1: 0, p2: 0 },
    firstSeat: context.firstSeat,
    winner: null,
  };
};

const isSeat = (seat: unknown): seat is Seat => seat === "p1" || seat === "p2";

export const isLegalPress = (state: CheeseState, seat: Seat, action: CheeseAction): boolean =>
  state.winner === null &&
  isSeat(seat) &&
  typeof action === "object" &&
  action !== null &&
  action.type === "press" &&
  typeof action.down === "boolean";

export const applyPress = (state: CheeseState, seat: Seat, action: CheeseAction): CheeseState => {
  if (!isLegalPress(state, seat, action)) {
    throw new Error(`cheese dash: ${seat} cannot press now`);
  }
  return {
    ...state,
    mice: { ...state.mice, [seat]: { ...state.mice[seat], pressed: action.down } },
  };
};

/** Seats in the order they grab a cheese when both touch it on one step. */
const grabOrder = (state: CheeseState): readonly Seat[] =>
  state.firstSeat === SEATS[0] ? SEATS : [otherSeat(SEATS[0]), SEATS[0]];

const placeNext = (state: CheeseState): CheeseState => ({
  ...state,
  cheese: placeCheese(state.cheeseSeed, state.cheeseIndex, state.mice),
  cheeseIndex: state.cheeseIndex + 1,
  cheeseStale: state.tick + CHEESE_STALE,
});

const collect = (state: CheeseState): CheeseState => {
  const { cheese, tick } = state;
  if (cheese === null) return tick < state.cheeseAt ? state : placeNext(state);
  const taker = grabOrder(state).find((seat) => touchesCheese(state.mice[seat], cheese));
  if (taker !== undefined) {
    const scores = { ...state.scores, [taker]: state.scores[taker] + 1 };
    return { ...state, scores, cheese: null, cheeseAt: tick + CHEESE_RESPAWN };
  }
  return tick >= state.cheeseStale ? placeNext(state) : state;
};

const decide = (scores: PerSeat<number>, tick: number): Seat | "draw" | null => {
  if (scores.p1 >= CHEESE_TO_WIN) return "p1";
  if (scores.p2 >= CHEESE_TO_WIN) return "p2";
  if (tick < GUARD_STEPS) return null;
  if (scores.p1 === scores.p2) return "draw";
  return scores.p1 > scores.p2 ? "p1" : "p2";
};

/** One fixed step: mice move, paws advance and hit, cheese is taken or moves, then the finish check. */
export const stepCheese = (state: CheeseState): CheeseState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  const mice = { p1: stepMouse(state.mice.p1), p2: stepMouse(state.mice.p2) };
  const spawn = advancePaws(
    state.paws,
    state.pawIndex,
    state.nextPawAt,
    tick,
    state.pawSeed,
    state.scores,
  );
  const hits = applyPawHits(spawn.paws, mice, tick);
  const moved: CheeseState = {
    ...state,
    tick,
    mice: hits.mice,
    paws: hits.paws,
    pawIndex: spawn.pawIndex,
    nextPawAt: spawn.nextPawAt,
  };
  const next = collect(moved);
  return { ...next, winner: decide(next.scores, tick) };
};

export const outcomeOf = (state: CheeseState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const viewOf = (state: CheeseState, seat: Seat): CheeseView => ({
  you: seat,
  tick: state.tick,
  mice: state.mice,
  cheese: state.cheese,
  paws: state.paws.map((paw) => pawView(paw, state.tick)),
  scores: state.scores,
  winner: state.winner,
});
