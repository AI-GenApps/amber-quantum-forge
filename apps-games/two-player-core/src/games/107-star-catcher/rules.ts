import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  FIRST_STAR_AT,
  GUARD_STEPS,
  HEIGHT,
  HOLE_RADIUS,
  IMMUNE_STEPS,
  STAR_FADE,
  STAR_GAP,
  STAR_TOUCH,
  STUN_STEPS,
  TARGET_STARS,
  WIDTH,
} from "./constants";
import type {
  Comet,
  CometView,
  Mover,
  Point,
  StarAction,
  StarCatcherView,
  StarEvent,
  StarState,
} from "./types";
import {
  distance,
  driftHole,
  flyComet,
  respawned,
  rollHoles,
  spawnPoint,
  worldStick,
} from "./world";

export const createState = ({ rng }: InitContext): StarState => ({
  tick: 0,
  comets: { p1: respawned("p1", 0), p2: respawned("p2", 0) },
  stars: { p1: 0, p2: 0 },
  holes: rollHoles(rng),
  star: null,
  nextStarAt: FIRST_STAR_AT,
  nextId: 1,
  lastStar: null,
  events: [],
});

export const winnerOf = (state: StarState): Seat | null =>
  state.stars.p1 >= TARGET_STARS ? "p1" : state.stars.p2 >= TARGET_STARS ? "p2" : null;

export const outcome = (state: StarState): RoundOutcome | null => {
  const winner = winnerOf(state);
  if (winner) return { winner };
  if (state.tick < GUARD_STEPS) return null;
  if (state.stars.p1 === state.stars.p2) return { winner: "draw" };
  return { winner: state.stars.p1 > state.stars.p2 ? "p1" : "p2" };
};

const inRange = (value: number): boolean => Number.isFinite(value) && Math.abs(value) <= 1;

/** A stick position needs two numbers from -1 to 1; lifting the finger is always fine. */
export const isLegal = (state: StarState, _seat: Seat, action: StarAction): boolean => {
  if (outcome(state) !== null) return false;
  if (action.type === "release") return true;
  return action.type === "steer" && inRange(action.x) && inRange(action.y);
};

export const applyInput = (state: StarState, seat: Seat, action: StarAction): StarState => {
  const stick = action.type === "steer" ? worldStick(seat, action.x, action.y) : { x: 0, y: 0 };
  return { ...state, comets: { ...state.comets, [seat]: { ...state.comets[seat], stick } } };
};

/** A comet inside a black hole's disc is swallowed: it loses a star and is out of the field for 1.5 s. */
const swallows = (comet: Comet, holes: readonly Mover[]): boolean =>
  comet.stun === 0 &&
  comet.immune === 0 &&
  holes.some((hole) => distance(comet, hole) < HOLE_RADIUS);

const tickComet = (
  seat: Seat,
  comet: Comet,
  holes: readonly Mover[],
  events: StarEvent[],
): Comet => {
  if (comet.stun > 0) {
    if (comet.stun > 1) return { ...comet, stun: comet.stun - 1 };
    events.push("respawn");
    return { ...respawned(seat, IMMUNE_STEPS), stick: comet.stick };
  }
  const moved = flyComet(comet, holes);
  return moved.immune > 0 ? { ...moved, immune: moved.immune - 1 } : moved;
};

/** The comet that takes the star: the closer one; on a tie the seat with fewer stars, then seat 1. */
const taker = (state: StarState, comets: PerSeat<Comet>, star: Point): Seat | null => {
  const touching = SEATS.filter(
    (seat) => comets[seat].stun === 0 && distance(comets[seat], star) < STAR_TOUCH,
  );
  if (touching.length < 2) return touching[0] ?? null;
  const gap = distance(comets.p1, star) - distance(comets.p2, star);
  if (gap !== 0) return gap < 0 ? "p1" : "p2";
  return state.stars.p2 < state.stars.p1 ? "p2" : "p1";
};

/** One fixed step: comets, holes, swallowing, then the star. */
export const stepState = (state: StarState, { rng }: StepContext): StarState => {
  const tick = state.tick + 1;
  const events: StarEvent[] = [];
  const holes = state.holes.map(driftHole);
  let comets: PerSeat<Comet> = {
    p1: tickComet("p1", state.comets.p1, holes, events),
    p2: tickComet("p2", state.comets.p2, holes, events),
  };
  let stars = state.stars;
  for (const seat of SEATS) {
    if (!swallows(comets[seat], holes)) continue;
    events.push("swallow");
    stars = { ...stars, [seat]: Math.max(0, stars[seat] - 1) };
    comets = { ...comets, [seat]: { ...comets[seat], vx: 0, vy: 0, stun: STUN_STEPS } };
  }
  let { star, nextStarAt, nextId, lastStar } = state;
  if (star === null && tick >= nextStarAt) {
    const point = spawnPoint(rng, holes, comets, lastStar);
    star = { ...point, id: nextId, born: tick };
    nextId += 1;
    events.push("spawn");
  } else if (star !== null && tick - star.born >= STAR_FADE) {
    const seat = taker({ ...state, stars }, comets, star);
    if (seat !== null) {
      stars = { ...stars, [seat]: stars[seat] + 1 };
      lastStar = { x: star.x, y: star.y };
      star = null;
      nextStarAt = tick + STAR_GAP;
      events.push("star");
    }
  }
  return { ...state, tick, comets, stars, holes, star, nextStarAt, nextId, lastStar, events };
};

export const scoreOf = (state: StarState): PerSeat<number> => state.stars;

/** A point in the seat's own frame: the field turned half a turn for the top seat. */
const own = (seat: Seat, point: Point): Point =>
  seat === "p1" ? point : { x: WIDTH - point.x, y: HEIGHT - point.y };

const moverView = (seat: Seat, mover: Mover): Mover => {
  const sign = seat === "p1" ? 1 : -1;
  return { ...own(seat, mover), vx: mover.vx * sign, vy: mover.vy * sign };
};

const cometView = (seat: Seat, state: StarState, who: Seat): CometView => {
  const comet = state.comets[who];
  return {
    ...moverView(seat, comet),
    stars: state.stars[who],
    stun: comet.stun,
    immune: comet.immune,
  };
};

export const viewOf = (state: StarState, seat: Seat): StarCatcherView => ({
  you: seat,
  tick: state.tick,
  width: WIDTH,
  height: HEIGHT,
  target: TARGET_STARS,
  own: cometView(seat, state, seat),
  rival: cometView(seat, state, otherSeat(seat)),
  star:
    state.star === null
      ? null
      : {
          ...own(seat, state.star),
          id: state.star.id,
          fade: Math.min(1, (state.tick - state.star.born) / STAR_FADE),
        },
  holes: state.holes.map((hole) => moverView(seat, hole)),
  events: state.events,
});
