import type { Point } from "../../input/geometry";
import type { PerSeat, Seat } from "../../match/seats";
import { AIM_LIMIT_TICKS } from "./constants";
import { simulateShot } from "./flight";
import { courseOf } from "./rules";
import { totals } from "./scoring";
import { chargeAt, fingerAngle, pullShot } from "./shot";
import { gateX } from "./top-course";
import type { BallView, PuttState, PuttView, Shot } from "./types";

/** Share of a flight the dotted preview shows: a quarter of a lob, a fifth of a roll. */
const PREVIEW_SHARE = { side: 0.25, top: 0.2 } as const;
const PREVIEW_EVERY = 3;

/** The shot the seat to move has armed now (a pull, or a finger angle with the charge so far). */
export const armedShot = (state: PuttState): Shot | null => {
  const { config } = state;
  if (config.input === "pull") return state.aim === null ? null : pullShot(config, state.aim);
  if (state.aim === null && state.holdTick === null) return null;
  const charge = state.holdTick === null ? 0 : chargeAt(state.tick - state.holdTick);
  return { angle: fingerAngle(config, state.aim), power: charge };
};

const previewOf = (state: PuttState, shot: Shot | null): readonly Point[] => {
  if (shot === null || shot.power <= 0) return [];
  const path: Point[] = [];
  const result = simulateShot(
    state.config,
    courseOf(state),
    state.lies[state.turn],
    shot,
    state.tick,
    path,
  );
  const keep = Math.max(1, Math.floor(result.ticks * PREVIEW_SHARE[state.config.plane]));
  return path.slice(0, keep).filter((_, i) => i % PREVIEW_EVERY === PREVIEW_EVERY - 1);
};

const ballsOf = (state: PuttState): PerSeat<BallView> => {
  const at = (seat: Seat): BallView => {
    const flying = state.stage === "flight" && state.turn === seat && state.flight !== null;
    const where = flying && state.flight ? state.flight.ball : state.lies[seat];
    return { x: where.x, y: where.y, holed: state.holed[seat] };
  };
  return { p1: at("p1"), p2: at("p2") };
};

/** Strokes (strokes game) or points so far, including the hole being played for strokes. */
export const scoreOf = (state: PuttState): PerSeat<number> => {
  const done = totals(state.config, state.history);
  if (state.config.scoring !== "strokes" || state.stage === "card" || state.stage === "over") {
    return done;
  }
  return { p1: done.p1 + state.used.p1, p2: done.p2 + state.used.p2 };
};

export const view = (state: PuttState, seat: Seat): PuttView => {
  const { config } = state;
  const course = courseOf(state);
  const mover = state.stage === "aim" && state.turn === seat;
  const shot = mover ? armedShot(state) : null;
  const tries = (s: Seat): number => (state.holed[s] ? 0 : config.maxTries - state.used[s]);
  return {
    you: seat,
    turn: state.turn,
    yourTurn: mover,
    stage: state.stage,
    tick: state.tick,
    stageAge: state.tick - state.stageTick,
    timeLeft:
      state.stage === "aim" ? Math.max(0, AIM_LIMIT_TICKS - (state.tick - state.stageTick)) : 0,
    holeNo: state.hole + 1,
    holeCount: config.matchHoles,
    suddenDeath: state.hole >= config.matchHoles,
    course,
    balls: ballsOf(state),
    used: state.used,
    triesLeft: { p1: tries("p1"), p2: tries("p2") },
    holed: state.holed,
    pull: mover ? state.aim : null,
    shot,
    preview: mover ? previewOf(state, shot) : [],
    holding: mover && state.holdTick !== null,
    charge: mover && state.holdTick !== null ? chargeAt(state.tick - state.holdTick) : null,
    gateX: course.plane === "top" && course.gate !== null ? gateX(course.gate, state.tick) : null,
    trail: state.trail,
    last: state.last,
    lastOwn: state.lastBy[seat],
    history: state.history,
    score: scoreOf(state),
    winner: state.winner,
  };
};
