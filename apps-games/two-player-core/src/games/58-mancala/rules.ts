import type { GridGameSpec, GridState } from "../../kits/grid";
import { otherSeat, type PerSeat, type Seat } from "../../match/seats";

/** Pits per row and stones per pit at the start; 48 stones in all. */
export const PITS = 6;
export const START_STONES = 4;
export const TOTAL_STONES = PITS * 2 * START_STONES;
/** Positions on a seat's sowing ring: its own six pits, its store, then the rival's six pits. */
export const RING = PITS * 2 + 1;
export const STORE = PITS;

/** Core action: lift all stones of one of your own pits (0 is the left pit as the seat sees it). */
export interface MancalaAction {
  readonly pit: number;
}

/** How the last move ended, for the view's sowing animation. */
export interface MancalaMove {
  readonly seat: Seat;
  readonly pit: number;
  /** Stones lifted from the pit. */
  readonly stones: number;
  /** Ring positions the stones went to, in order (0..5 own pits, 6 own store, 7..12 rival pits). */
  readonly path: readonly number[];
  /** Stones moved to the store by a capture (the captured stones plus the last stone), else 0. */
  readonly captured: number;
  /** The last stone landed in the seat's own store: it moves again. */
  readonly extraTurn: boolean;
}

export interface MancalaState extends GridState {
  /** Stones per pit, each row indexed from the left as that seat sees it. */
  readonly pits: PerSeat<readonly number[]>;
  readonly stores: PerSeat<number>;
  readonly winner: Seat | "draw" | null;
  readonly last: MancalaMove | null;
}

export const initialState = (firstSeat: Seat): MancalaState => ({
  pits: {
    p1: Array.from({ length: PITS }, () => START_STONES),
    p2: Array.from({ length: PITS }, () => START_STONES),
  },
  stores: { p1: 0, p2: 0 },
  turn: firstSeat,
  winner: null,
  last: null,
});

export const isPit = (pit: unknown): pit is number =>
  typeof pit === "number" && Number.isInteger(pit) && pit >= 0 && pit < PITS;

/** The pit across the board from own pit `pit` (they face each other). */
export const oppositePit = (pit: number): number => PITS - 1 - pit;

/** Non-empty pits of `seat`, left to right. Empty once the round is decided. */
export const openPits = (state: MancalaState, seat: Seat): readonly number[] => {
  if (state.winner !== null) return [];
  const open: number[] = [];
  for (let pit = 0; pit < PITS; pit += 1) {
    if ((state.pits[seat][pit] ?? 0) > 0) open.push(pit);
  }
  return open;
};

export const rowTotal = (state: MancalaState, seat: Seat): number =>
  state.pits[seat].reduce((sum, stones) => sum + stones, 0);

const decide = (stores: PerSeat<number>): Seat | "draw" =>
  stores.p1 === stores.p2 ? "draw" : stores.p1 > stores.p2 ? "p1" : "p2";

/**
 * Sows pit `pit` of `seat`. Returns the next state: it resolves the lap, the capture, the extra turn
 * and the end of the round (a seat with an empty row ends it, the other seat banks its own row).
 */
export const sow = (state: MancalaState, seat: Seat, action: MancalaAction): MancalaState => {
  if (state.winner !== null) throw new Error("mancala: the round is over");
  if (!isPit(action?.pit))
    throw new RangeError(`mancala: pit ${String(action?.pit)} does not exist`);
  const rival = otherSeat(seat);
  const own = [...state.pits[seat]];
  const foe = [...state.pits[rival]];
  const stones = own[action.pit] ?? 0;
  if (stones === 0) throw new RangeError(`mancala: pit ${action.pit} is empty`);
  own[action.pit] = 0;
  let store = state.stores[seat];
  const path: number[] = [];
  let at = action.pit;
  let landedEmpty = false;
  for (let i = 0; i < stones; i += 1) {
    at = (at + 1) % RING;
    path.push(at);
    if (at === STORE) {
      store += 1;
    } else if (at < STORE) {
      landedEmpty = own[at] === 0;
      own[at] = (own[at] ?? 0) + 1;
    } else {
      foe[at - STORE - 1] = (foe[at - STORE - 1] ?? 0) + 1;
    }
  }
  const extraTurn = at === STORE;
  let captured = 0;
  if (at < STORE && landedEmpty) {
    const across = foe[oppositePit(at)] ?? 0;
    if (across > 0) {
      captured = across + 1;
      store += captured;
      foe[oppositePit(at)] = 0;
      own[at] = 0;
    }
  }
  const stores = { ...state.stores, [seat]: store } as PerSeat<number>;
  const next: MancalaState = {
    pits: { ...state.pits, [seat]: own, [rival]: foe } as PerSeat<readonly number[]>,
    stores,
    turn: extraTurn ? seat : rival,
    winner: null,
    last: { seat, pit: action.pit, stones, path, captured, extraTurn },
  };
  return settle(next);
};

/** Ends the round when a row is empty: the other seat moves its remaining stones to its store. */
export const settle = (state: MancalaState): MancalaState => {
  const empty = { p1: rowTotal(state, "p1") === 0, p2: rowTotal(state, "p2") === 0 };
  if (!empty.p1 && !empty.p2) return state;
  const swept = {
    p1: state.stores.p1 + rowTotal(state, "p1"),
    p2: state.stores.p2 + rowTotal(state, "p2"),
  };
  const zero = Array.from({ length: PITS }, () => 0);
  return {
    ...state,
    pits: { p1: zero, p2: zero },
    stores: swept,
    winner: decide(swept),
  };
};

/** Whether picking `pit` for `seat` would end in the seat's store (an extra turn). */
export const endsInStore = (state: MancalaState, seat: Seat, pit: number): boolean =>
  (pit + (state.pits[seat][pit] ?? 0)) % RING === STORE;

/** Whether picking `pit` for `seat` would capture; reads the real result of the move. */
export const capturesWith = (state: MancalaState, seat: Seat, pit: number): boolean =>
  sow(state, seat, { pit }).last?.captured !== 0;

export const mancalaSpec: GridGameSpec<MancalaState, MancalaAction> = {
  id: "58-mancala",
  match: { pointsToWin: 1, maxRounds: 1 },
  botThinkTicks: { 1: 42, 2: 54, 3: 66 },
  init: ({ firstSeat }) => initialState(firstSeat),
  legalActions: (state, seat) => openPits(state, seat).map((pit) => ({ pit })),
  play: sow,
  result: (state) => state.winner,
  score: (state) => state.stores,
  actionKey: (action) => (isPit(action?.pit) ? `pit ${action.pit}` : "invalid"),
};
