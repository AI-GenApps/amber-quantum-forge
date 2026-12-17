import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import {
  FALL_LOSS,
  FISH_ON_ICE,
  FISH_RESPAWN_TICKS,
  FISH_TAKE_DISTANCE,
  GUARD_TICKS,
  HOLE,
  IMMUNE_TICKS,
  OUT_TICKS,
  START,
  STICK_TOLERANCE,
  TARGET_FISH,
} from "./constants";
import { spawnFish } from "./fish";
import { stickToWorld, turnPoint, turnVelocity } from "./frame";
import { distance, inHole, moveBird, shove } from "./physics";
import type { Bird, BirdView, IceAction, IceEvent, IceState, IceView, Vec } from "./types";

const REST: Vec = { x: 0, y: 0 };

const startBird = (seat: Seat): Bird => ({
  ...START[seat],
  vx: 0,
  vy: 0,
  stick: REST,
  held: false,
  out: 0,
  immune: 0,
});

/** `options.targetFish` overrides the 30-fish target (a tuning knob and a test hook). */
export const targetOf = (options: InitContext["options"]): number => {
  const value = options.targetFish;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : TARGET_FISH;
};

export const initIce = ({ rng, options }: InitContext): IceState => {
  const fish: Vec[] = [];
  for (let i = 0; i < FISH_ON_ICE; i += 1) fish.push(spawnFish(rng, fish));
  return {
    tick: 0,
    birds: { p1: startBird("p1"), p2: startBird("p2") },
    fish,
    pending: [],
    count: { p1: 0, p2: 0 },
    target: targetOf(options),
    winner: null,
    events: [],
  };
};

const isStickValue = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1 + STICK_TOLERANCE;

export const isLegal = (state: IceState, seat: Seat, action: IceAction): boolean => {
  if (state.winner !== null || !SEATS.includes(seat)) return false;
  if (action === null || typeof action !== "object" || action.seat !== seat) return false;
  if (action.type === "release") return true;
  return action.type === "steer" && isStickValue(action.x) && isStickValue(action.y);
};

const clampStick = (x: number, y: number): Vec => {
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
};

/** A steer puts the finger down (the bird walks); a release lifts it (the bird slides). */
export const applyInput = (state: IceState, seat: Seat, action: IceAction): IceState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`115-ice-waddle: ${seat} sent an input the rules refuse`);
  }
  const bird = state.birds[seat];
  const next: Bird =
    action.type === "release"
      ? { ...bird, stick: REST, held: false }
      : { ...bird, stick: clampStick(action.x, action.y), held: true };
  return { ...state, birds: { ...state.birds, [seat]: next } };
};

/** A bird that is out is frozen; when its time is up it respawns stopped, with hole immunity. */
const advanceBird = (seat: Seat, bird: Bird, events: IceEvent[]): Bird => {
  if (bird.out > 1) return { ...bird, out: bird.out - 1 };
  if (bird.out === 1) {
    events.push({ kind: "respawn", seat });
    return { ...startBird(seat), immune: IMMUNE_TICKS };
  }
  const moved = moveBird(bird, stickToWorld(seat, bird.stick));
  return { ...moved, immune: Math.max(0, bird.immune - 1) };
};

const fallIfInHole = (seat: Seat, bird: Bird, events: IceEvent[]): Bird => {
  if (bird.out > 0 || bird.immune > 0 || !inHole(bird)) return bird;
  events.push({ kind: "fall", seat });
  return { ...bird, vx: 0, vy: 0, stick: REST, held: false, out: OUT_TICKS };
};

/** Seat order alternates every step, so a fish both birds touch is not always seat 1's. */
const order = (tick: number): readonly Seat[] => (tick % 2 === 0 ? ["p1", "p2"] : ["p2", "p1"]);

const finish = (state: IceState, count: PerSeat<number>): Seat | "draw" | null => {
  const reached = SEATS.filter((seat) => count[seat] >= state.target);
  if (reached.length === 2)
    return count.p1 === count.p2 ? "draw" : count.p1 > count.p2 ? "p1" : "p2";
  if (reached.length === 1) return reached[0] ?? null;
  if (state.tick + 1 < GUARD_TICKS) return null;
  return count.p1 === count.p2 ? "draw" : count.p1 > count.p2 ? "p1" : "p2";
};

export const stepIce = (state: IceState, { rng }: StepContext): IceState => {
  const tick = state.tick + 1;
  if (state.winner !== null) return { ...state, tick, events: [] };
  const events: IceEvent[] = [];
  let birds: PerSeat<Bird> = {
    p1: advanceBird("p1", state.birds.p1, events),
    p2: advanceBird("p2", state.birds.p2, events),
  };
  if (birds.p1.out === 0 && birds.p2.out === 0) {
    const hit = shove(birds.p1, birds.p2);
    if (hit.hit) events.push({ kind: "bump", seat: "p1" });
    birds = { p1: hit.a, p2: hit.b };
  }
  birds = { p1: fallIfInHole("p1", birds.p1, events), p2: fallIfInHole("p2", birds.p2, events) };
  const count = { ...state.count };
  for (const event of events) {
    if (event.kind === "fall") count[event.seat] = Math.max(0, count[event.seat] - FALL_LOSS);
  }
  let fish = [...state.fish];
  const pending = state.pending.map((left) => left - 1);
  for (const seat of order(state.tick)) {
    if (birds[seat].out > 0) continue;
    const taken = fish.findIndex((f) => distance(f, birds[seat]) < FISH_TAKE_DISTANCE);
    if (taken < 0) continue;
    fish = fish.filter((_, index) => index !== taken);
    pending.push(FISH_RESPAWN_TICKS);
    count[seat] += 1;
    events.push({ kind: "fish", seat });
  }
  const waiting: number[] = [];
  for (const left of pending) {
    if (left > 0) waiting.push(left);
    else fish.push(spawnFish(rng, fish));
  }
  const next = { ...state, tick, birds, fish, pending: waiting, count, events };
  return { ...next, winner: finish(state, count) };
};

export const outcomeOf = (state: IceState): RoundOutcome | null =>
  state.winner === null ? null : { winner: state.winner };

export const scoreOf = (state: IceState): PerSeat<number> => state.count;

const birdView = (seat: Seat, bird: Bird): BirdView => {
  const at = turnPoint(seat, bird);
  const speed = turnVelocity(seat, { x: bird.vx, y: bird.vy });
  return {
    x: at.x,
    y: at.y,
    vx: speed.x,
    vy: speed.y,
    held: bird.held,
    out: bird.out,
    immune: bird.immune,
  };
};

/** Everything is public; the seat sees the rink in its own frame (own bird at the bottom). */
export const viewOf = (state: IceState, seat: Seat): IceView => ({
  you: seat,
  tick: state.tick,
  own: { ...birdView(seat, state.birds[seat]), stick: state.birds[seat].stick },
  rival: birdView(seat, state.birds[otherSeat(seat)]),
  fish: state.fish.map((f) => turnPoint(seat, f)),
  hole: { ...turnPoint(seat, HOLE), r: HOLE.r },
  count: { own: state.count[seat], rival: state.count[otherSeat(seat)] },
  target: state.target,
  winner: state.winner,
  events: state.events,
});
