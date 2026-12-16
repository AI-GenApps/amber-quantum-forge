import type { Rng } from "@web-games/kit";
import { type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import type { Bird, FlapAction, FlapResult, SpikeState, SpikeView } from "./types";
import {
  BIRD_RADIUS,
  planWaves,
  ROUND_CAP_TICKS,
  SKY_HEIGHT,
  spikeDepth,
  TICKS_PER_SECOND,
  upcomingWaves,
} from "./waves";

export const GRAVITY = 900;
/** Vertical speed a flap sets, up is negative. */
export const FLAP_SPEED = -330;
export const MAX_FALL_SPEED = 480;

const START_BIRD: Bird = {
  y: SKY_HEIGHT / 2,
  vy: 0,
  alive: true,
  diedAt: null,
  flapAt: null,
};

export const initSpike = (rng: Rng): SpikeState => ({
  tick: 0,
  birds: { p1: START_BIRD, p2: START_BIRD },
  waves: planWaves(rng),
  result: null,
});

export const isLegal = (state: SpikeState, seat: Seat, action: FlapAction): boolean =>
  state.result === null &&
  SEATS.includes(seat) &&
  action?.type === "flap" &&
  state.birds[seat].alive;

export const apply = (state: SpikeState, seat: Seat, action: FlapAction): SpikeState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`82-spike-flap: ${seat} cannot flap now`);
  }
  const bird = { ...state.birds[seat], vy: FLAP_SPEED, flapAt: state.tick };
  return { ...state, birds: { ...state.birds, [seat]: bird } };
};

/** True when the bird touches the ceiling strip, the floor strip or an extended spike. */
export const touchesSpike = (state: SpikeState, y: number, tick: number): boolean =>
  y - BIRD_RADIUS <= spikeDepth(state.waves, "top", tick) ||
  y + BIRD_RADIUS >= SKY_HEIGHT - spikeDepth(state.waves, "bottom", tick);

const fly = (state: SpikeState, bird: Bird, tick: number): Bird => {
  if (!bird.alive) return bird;
  const vy = Math.min(bird.vy + GRAVITY / TICKS_PER_SECOND, MAX_FALL_SPEED);
  const y = bird.y + vy / TICKS_PER_SECOND;
  const out = touchesSpike(state, y, tick);
  return { ...bird, y, vy, alive: !out, diedAt: out ? tick : null };
};

/** Exactly one bird out: the other wins. Both out on the same step, or both alive at the 60 s cap: a draw. */
const decide = (birds: PerSeat<Bird>, tick: number): FlapResult | null => {
  const [a, b] = [birds.p1.alive, birds.p2.alive];
  if (a && !b) return "p1";
  if (b && !a) return "p2";
  if (!a && !b) return "draw";
  return tick >= ROUND_CAP_TICKS ? "draw" : null;
};

/** One fixed step: gravity, movement, spike hits, and the verdict. */
export const step = (state: SpikeState): SpikeState => {
  if (state.result !== null) return state;
  const tick = state.tick + 1;
  const birds = { p1: fly(state, state.birds.p1, tick), p2: fly(state, state.birds.p2, tick) };
  return { ...state, tick, birds, result: decide(birds, tick) };
};

export const outcome = (state: SpikeState): RoundOutcome | null =>
  state.result === null ? null : { winner: state.result };

/** Steps a seat has survived so far (public to both seats). */
export const survival = (state: SpikeState): PerSeat<number> => ({
  p1: state.birds.p1.diedAt ?? state.tick,
  p2: state.birds.p2.diedAt ?? state.tick,
});

export const view = (state: SpikeState, seat: Seat): SpikeView => {
  const bird = state.birds[seat];
  return {
    you: seat,
    tick: state.tick,
    y: bird.y,
    vy: bird.vy,
    alive: bird.alive,
    flapAt: bird.flapAt,
    ceiling: spikeDepth(state.waves, "top", state.tick),
    floor: spikeDepth(state.waves, "bottom", state.tick),
    waves: upcomingWaves(state.waves, state.tick),
    survival: survival(state),
    result: state.result,
  };
};
