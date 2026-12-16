import { otherSeat, type PerSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome, StepContext } from "../../match/types";
import { FIRST_WAVE_AT, GUARD_STEPS, HOP_STEPS, SIZE, STARTS } from "./constants";
import { DIRS, hasTile, inGrid, ownTile, rollStones, stepTile, worldDir } from "./floor";
import type {
  Dir,
  HopAction,
  Hopper,
  HopperView,
  SpikeEvent,
  SpikeState,
  SpikeView,
  Tile,
  Wave,
  WaveView,
} from "./types";
import { isHit, lethalTiles, phaseOf, rollWave, settingAt } from "./waves";

const standing = (start: Tile): Hopper => ({ ...start, hop: null, queued: null });

export const createState = ({ rng }: InitContext): SpikeState => ({
  tick: 0,
  stones: rollStones(rng),
  hoppers: { p1: standing(STARTS.p1), p2: standing(STARTS.p2) },
  waves: [],
  nextWaveAt: FIRST_WAVE_AT,
  nextId: 1,
  survived: 0,
  hit: { p1: false, p2: false },
  events: [],
});

/** The tiles a hopper holds: where it stands (or started) and where a hop in flight will land. */
const held = (hopper: Hopper): readonly Tile[] => (hopper.hop ? [hopper, hopper.hop] : [hopper]);

const canEnter = (state: SpikeState, seat: Seat, tile: Tile): boolean =>
  inGrid(tile) &&
  !hasTile(state.stones, tile) &&
  !hasTile(held(state.hoppers[otherSeat(seat)]), tile);

export const outcome = (state: SpikeState): RoundOutcome | null => {
  const { p1, p2 } = state.hit;
  if (p1 && p2) return { winner: "draw" };
  if (p1) return { winner: "p2" };
  if (p2) return { winner: "p1" };
  return state.tick >= GUARD_STEPS ? { winner: "draw" } : null;
};

/**
 * A swipe hops one tile. A swipe into a stone, the wall or the other hopper's tile (or the tile it
 * is hopping to) is ignored; one swipe made mid-hop waits in the single queue slot.
 */
export const isLegal = (state: SpikeState, seat: Seat, action: HopAction): boolean => {
  if (action.type !== "hop" || !DIRS.includes(action.dir) || outcome(state) !== null) return false;
  const hopper = state.hoppers[seat];
  const dir = worldDir(seat, action.dir);
  if (hopper.hop) {
    const target = stepTile(hopper.hop, dir);
    return hopper.queued === null && inGrid(target) && !hasTile(state.stones, target);
  }
  return canEnter(state, seat, stepTile(hopper, dir));
};

const startHop = (hopper: Hopper, dir: Dir): Hopper => {
  const to = stepTile(hopper, dir);
  return { ...hopper, hop: { ...to, left: HOP_STEPS }, queued: null };
};

export const applyHop = (state: SpikeState, seat: Seat, action: HopAction): SpikeState => {
  const hopper = state.hoppers[seat];
  const dir = worldDir(seat, action.dir);
  const next = hopper.hop ? { ...hopper, queued: dir } : startHop(hopper, dir);
  return {
    ...state,
    hoppers: { ...state.hoppers, [seat]: next },
    events: [...state.events, "hop"],
  };
};

/** Moves a hop on by one step; a landed hopper starts its queued hop when that is still open. */
const advanceHopper = (state: SpikeState, seat: Seat): Hopper => {
  const hopper = state.hoppers[seat];
  if (!hopper.hop) return hopper;
  if (hopper.hop.left > 1) return { ...hopper, hop: { ...hopper.hop, left: hopper.hop.left - 1 } };
  const landed: Hopper = { col: hopper.hop.col, row: hopper.hop.row, hop: null, queued: null };
  if (hopper.queued === null) return landed;
  const moved = { ...state, hoppers: { ...state.hoppers, [seat]: landed } };
  return canEnter(moved, seat, stepTile(landed, hopper.queued))
    ? startHop(landed, hopper.queued)
    : landed;
};

/** A wave is done once its spikes have retracted. */
const isDone = (wave: Wave, tick: number): boolean => phaseOf(wave, tick) === null;

/** One fixed step: hops, a new wave when due, spikes, hits. */
export const stepState = (state: SpikeState, { rng }: StepContext): SpikeState => {
  const tick = state.tick + 1;
  const events: SpikeEvent[] = [];
  const hoppers: PerSeat<Hopper> = {
    p1: advanceHopper(state, "p1"),
    p2: advanceHopper(state, "p2"),
  };
  let { waves, nextWaveAt, nextId } = state;
  if (tick >= nextWaveAt) {
    const wave = rollWave(nextId, tick, state.stones, [hoppers.p1, hoppers.p2], rng);
    if (wave) {
      waves = [...waves, wave];
      nextId += 1;
      events.push("wave");
    }
    nextWaveAt = tick + settingAt(tick).interval;
  }
  const lethal = waves.flatMap((wave) => lethalTiles(wave, tick));
  if (waves.some((wave) => phaseOf(wave, tick)?.phase === "thrust")) events.push("thrust");
  const hit: PerSeat<boolean> = {
    p1: state.hit.p1 || isHit(hoppers.p1, lethal),
    p2: state.hit.p2 || isHit(hoppers.p2, lethal),
  };
  if (hit.p1 || hit.p2) events.push("hit");
  const finished = waves.filter((wave) => isDone(wave, tick));
  return {
    ...state,
    tick,
    hoppers,
    waves: waves.filter((wave) => !isDone(wave, tick)),
    nextWaveAt,
    nextId,
    survived: state.survived + finished.length,
    hit,
    events,
  };
};

export const scoreOf = (state: SpikeState): PerSeat<number> => ({
  p1: state.survived,
  p2: state.survived,
});

const hopperView = (seat: Seat, hopper: Hopper): HopperView => ({
  ...ownTile(seat, hopper),
  hop: hopper.hop ? { ...ownTile(seat, hopper.hop), left: hopper.hop.left } : null,
  queued: hopper.queued === null ? null : worldDir(seat, hopper.queued),
});

const waveView = (seat: Seat, wave: Wave, tick: number): WaveView | null => {
  const state = phaseOf(wave, tick);
  if (state === null) return null;
  return {
    id: wave.id,
    phase: state.phase,
    left: state.left,
    lines: wave.lines.map((line) =>
      seat === "p1"
        ? line
        : {
            axis: line.axis,
            index: SIZE - 1 - line.index,
            from: line.from === "start" ? "end" : "start",
          },
    ),
    danger: wave.reach.flat().map((tile) => ownTile(seat, tile)),
    lethal: lethalTiles(wave, tick).map((tile) => ownTile(seat, tile)),
  };
};

export const viewOf = (state: SpikeState, seat: Seat): SpikeView => ({
  you: seat,
  tick: state.tick,
  size: SIZE,
  stones: state.stones.map((tile) => ownTile(seat, tile)),
  own: hopperView(seat, state.hoppers[seat]),
  rival: hopperView(seat, state.hoppers[otherSeat(seat)]),
  waves: state.waves.flatMap((wave) => waveView(seat, wave, state.tick) ?? []),
  survived: state.survived,
  events: state.events,
});

export const legalActions = (state: SpikeState, seat: Seat): readonly HopAction[] =>
  DIRS.map((dir): HopAction => ({ type: "hop", dir })).filter((action) =>
    isLegal(state, seat, action),
  );
