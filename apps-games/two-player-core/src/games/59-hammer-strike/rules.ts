import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  AUTO_FIRE_TICKS,
  angleAt,
  hitScore,
  PERIOD,
  RESULT_TICKS,
  SWINGS,
  speedFor,
  TICKS_PER_SECOND,
} from "./gauge";
import type { HammerAction, HammerState, HammerView } from "./types";

const NO_HITS: PerSeat<number | null> = { p1: null, p2: null };

/** Seeded start phases: seat 2 starts 60 to 180 degrees of path away from seat 1, so the two needles never match. */
const startPositions = (rng: Rng): PerSeat<number> => {
  const p1 = rng.float(0, PERIOD);
  return { p1, p2: (p1 + rng.float(PERIOD / 4, (PERIOD * 3) / 4)) % PERIOD };
};

export const initHammer = (rng: Rng): HammerState => ({
  tick: 0,
  swing: 1,
  phase: "swinging",
  pos: startPositions(rng),
  elapsed: 0,
  hits: NO_HITS,
  stopAngles: NO_HITS,
  totals: { p1: 0, p2: 0 },
  beat: 0,
  winner: null,
});

export const isLegal = (state: HammerState, seat: Seat, action: HammerAction): boolean =>
  state.phase === "swinging" &&
  SEATS.includes(seat) &&
  action?.type === "tap" &&
  state.hits[seat] === null;

/** Both seats have struck: show the beat and add the hits to the totals. */
const settle = (state: HammerState): HammerState => {
  const { p1, p2 } = state.hits;
  if (p1 === null || p2 === null) return state;
  return {
    ...state,
    phase: "result",
    beat: RESULT_TICKS,
    totals: { p1: state.totals.p1 + p1, p2: state.totals.p2 + p2 },
  };
};

/** Stops `seat`'s needle at its current angle and scores the hit. */
const strike = (state: HammerState, seat: Seat): HammerState => {
  const angle = angleAt(state.pos[seat]);
  return settle({
    ...state,
    hits: { ...state.hits, [seat]: hitScore(angle) },
    stopAngles: { ...state.stopAngles, [seat]: angle },
  });
};

export const apply = (state: HammerState, seat: Seat, action: HammerAction): HammerState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`59-hammer-strike: ${seat} cannot strike now`);
  }
  return strike(state, seat);
};

/** After the beat: decide the round, or start the next swing. Sudden death repeats until the totals differ. */
const afterBeat = (state: HammerState, rng: Rng): HammerState => {
  const { p1, p2 } = state.totals;
  if (state.swing >= SWINGS && p1 !== p2) {
    return { ...state, phase: "done", beat: 0, winner: p1 > p2 ? "p1" : "p2" };
  }
  return {
    ...state,
    swing: state.swing + 1,
    phase: "swinging",
    pos: startPositions(rng),
    elapsed: 0,
    hits: NO_HITS,
    stopAngles: NO_HITS,
    beat: 0,
  };
};

const swingStep = (state: HammerState): HammerState => {
  const advance = (speedFor(state.swing) / TICKS_PER_SECOND) % PERIOD;
  const moved: HammerState = {
    ...state,
    elapsed: state.elapsed + 1,
    pos: {
      p1: state.hits.p1 === null ? (state.pos.p1 + advance) % PERIOD : state.pos.p1,
      p2: state.hits.p2 === null ? (state.pos.p2 + advance) % PERIOD : state.pos.p2,
    },
  };
  if (moved.elapsed < AUTO_FIRE_TICKS) return moved;
  return SEATS.reduce((s, seat) => (s.hits[seat] === null ? strike(s, seat) : s), moved);
};

/** One fixed step: the needles move, an unstruck needle fires by itself after 4 s, the beat counts down. */
export const step = (state: HammerState, rng: Rng): HammerState => {
  if (state.phase === "done") return state;
  const next = { ...state, tick: state.tick + 1 };
  if (state.phase === "swinging") return swingStep(next);
  const left = next.beat - 1;
  return left > 0 ? { ...next, beat: left } : afterBeat(next, rng);
};

export const outcome = (state: HammerState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const view = (state: HammerState, seat: Seat): HammerView => {
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const over = state.phase !== "swinging";
  return {
    you: seat,
    tick: state.tick,
    swing: state.swing,
    sudden: state.swing > SWINGS,
    speed: speedFor(state.swing),
    phase: state.phase,
    angle: state.stopAngles[seat] ?? angleAt(state.pos[seat]),
    struck: state.hits[seat] !== null,
    ownHit: state.hits[seat],
    rivalHit: over ? state.hits[rival] : null,
    totals: state.totals,
    winner: state.winner,
  };
};
