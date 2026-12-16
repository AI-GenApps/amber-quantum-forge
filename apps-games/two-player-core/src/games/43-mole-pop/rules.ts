import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import type { Mole, MoleAction, MoleKind, MoleState, MoleView } from "./types";

export const HOLES = 9;
export const POINTS_TO_WIN = 30;
/** Most moles up at once in one half. */
export const MAX_UP = 3;
/** Steps (60 per second). */
export const FIRST_WAVE_TICKS = 30;
export const HIT_DELAY_TICKS = 6;
export const HIT_DROP_TICKS = 18;
const LIFE_START = 72;
const LIFE_STEP = 6;
const LIFE_MIN = 48;
const WAVE_START = 48;
const WAVE_STEP = 5;
const WAVE_MIN = 33;
const WAVE_JITTER = 9;
/** Chance that a wave's mole wears the seat's own colour. */
export const MINE_CHANCE = 0.55;

/** The two seat names of a state, in one place. */
const both = <T>(make: (seat: Seat) => T): PerSeat<T> => ({ p1: make("p1"), p2: make("p2") });

const tier = (state: MoleState): number =>
  Math.floor(Math.max(state.scores.p1, state.scores.p2) / 10);

/** Steps a new mole stays up: 1.2 s at the start, 0.1 s less for every 10 points the leader has, never below 0.8 s. */
export const lifeFor = (state: MoleState): number =>
  Math.max(LIFE_MIN, LIFE_START - LIFE_STEP * tier(state));

/** Steps between waves: 0.8 s at the start, shorter the same way, never below 0.55 s. */
export const waveGap = (state: MoleState): number =>
  Math.max(WAVE_MIN, WAVE_START - WAVE_STEP * tier(state));

export const initMole = (): MoleState => ({
  tick: 0,
  scores: { p1: 0, p2: 0 },
  moles: { p1: [], p2: [] },
  nextWave: FIRST_WAVE_TICKS,
  born: 0,
  winner: null,
});

/** A mole can be hit from 0.1 s after it starts rising until it is fully down, unless already hit. */
export const isHittable = (mole: Mole, tick: number): boolean =>
  mole.hitAt === null && tick - mole.bornAt >= HIT_DELAY_TICKS && tick - mole.bornAt < mole.life;

export const isLegal = (state: MoleState, seat: Seat, action: MoleAction): boolean =>
  state.winner === null &&
  SEATS.includes(seat) &&
  action?.type === "tap" &&
  Number.isInteger(action.hole) &&
  action.hole >= 0 &&
  action.hole < HOLES;

/** A tap on a hole with a hittable mole scores or costs a point; any other tap does nothing. */
export const apply = (state: MoleState, seat: Seat, action: MoleAction): MoleState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`43-mole-pop: ${seat} cannot tap hole ${String(action?.hole)} now`);
  }
  const target = state.moles[seat].find(
    (mole) => mole.hole === action.hole && isHittable(mole, state.tick),
  );
  if (!target) return state;
  const moles = state.moles[seat].map((mole) =>
    mole === target ? { ...mole, hitAt: state.tick } : mole,
  );
  const points =
    target.kind === "mine" ? state.scores[seat] + 1 : Math.max(0, state.scores[seat] - 1);
  return {
    ...state,
    scores: { ...state.scores, [seat]: points },
    moles: { ...state.moles, [seat]: moles },
    winner: points >= POINTS_TO_WIN ? seat : null,
  };
};

const stillHere = (mole: Mole, tick: number): boolean =>
  mole.hitAt === null ? tick - mole.bornAt < mole.life : tick - mole.hitAt < HIT_DROP_TICKS;

/** Holes that are empty in both halves, and the count of live moles, so a wave stays mirrored. */
const freeHoles = (moles: PerSeat<readonly Mole[]>): number[] => {
  const used = new Set([...moles.p1, ...moles.p2].map((mole) => mole.hole));
  return Array.from({ length: HOLES }, (_, hole) => hole).filter((hole) => !used.has(hole));
};

const upCount = (moles: readonly Mole[]): number => moles.filter((m) => m.hitAt === null).length;

const spawn = (state: MoleState, rng: Rng): MoleState => {
  const free = freeHoles(state.moles);
  const room = SEATS.every((seat) => upCount(state.moles[seat]) < MAX_UP);
  if (free.length === 0 || !room) return state;
  const hole = rng.pick(free);
  const kind: MoleKind = rng.chance(MINE_CHANCE) ? "mine" : "rival";
  const mole: Mole = {
    id: state.born,
    hole,
    kind,
    bornAt: state.tick,
    life: lifeFor(state),
    hitAt: null,
  };
  return {
    ...state,
    born: state.born + 1,
    moles: both((seat) => [...state.moles[seat], mole]),
  };
};

/** One fixed step: clock, moles going back down, and the next wave when it is due. */
export const step = (state: MoleState, rng: Rng): MoleState => {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  let next: MoleState = {
    ...state,
    tick,
    nextWave: state.nextWave - 1,
    moles: both((seat) => state.moles[seat].filter((mole) => stillHere(mole, tick))),
  };
  if (next.nextWave <= 0) {
    next = spawn(next, rng);
    next = { ...next, nextWave: waveGap(next) + rng.range(-WAVE_JITTER, WAVE_JITTER) };
  }
  return next;
};

export const outcome = (state: MoleState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: MoleState, seat: Seat): MoleView => ({
  you: seat,
  tick: state.tick,
  scores: state.scores,
  moles: state.moles[seat],
  winner: state.winner,
});
