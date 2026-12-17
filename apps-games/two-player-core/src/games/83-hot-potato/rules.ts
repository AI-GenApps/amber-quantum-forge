import type { Rng } from "@web-games/kit";
import { otherSeat, type Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import {
  FLAMING_BELOW_TICKS,
  FLIGHT_TICKS,
  FUMBLE_LOCK_TICKS,
  FUSE_MAX_TICKS,
  FUSE_MIN_TICKS,
  HOT_BELOW_TICKS,
} from "./config";
import { inZoneAfter, meterView, newMeter } from "./meter";
import type { Heat, PotatoState, PotatoView, ThrowAction } from "./types";

/** A round starts with the potato in the hand of `firstSeat`, with the longest, widest meter. */
export const initialState = (rng: Rng, firstSeat: Seat): PotatoState => ({
  tick: 0,
  fuse: rng.range(FUSE_MIN_TICKS, FUSE_MAX_TICKS),
  holder: firstSeat,
  flight: null,
  passes: 0,
  meter: newMeter(0, rng),
  locks: { p1: 0, p2: 0 },
  throws: { p1: 0, p2: 0 },
  loser: null,
});

/** Only the holder may throw, and not during a fumble lockout, in flight or after the blast. */
export const isLegal = (state: PotatoState, seat: Seat, action: ThrowAction): boolean =>
  state.loser === null &&
  (seat === "p1" || seat === "p2") &&
  action?.type === "throw" &&
  state.holder === seat &&
  state.flight === null &&
  state.locks[seat] === 0;

/** A throw with the marker in the green zone flies to the rival; any other throw is a fumble. */
export const apply = (state: PotatoState, seat: Seat, action: ThrowAction): PotatoState => {
  if (!isLegal(state, seat, action)) {
    throw new Error(`83-hot-potato: ${seat} cannot throw now`);
  }
  if (!inZoneAfter(state.meter, 0)) {
    return { ...state, locks: { ...state.locks, [seat]: FUMBLE_LOCK_TICKS } };
  }
  return {
    ...state,
    holder: null,
    flight: { to: otherSeat(seat), left: FLIGHT_TICKS },
    passes: state.passes + 1,
    throws: { ...state.throws, [seat]: state.throws[seat] + 1 },
  };
};

/** One fixed step: the fuse burns, the marker sweeps, a flying potato may land, the fuse may end. */
export const step = (state: PotatoState, rng: Rng): PotatoState => {
  if (state.loser !== null) return state;
  const fuse = state.fuse - 1;
  const locks = { p1: Math.max(0, state.locks.p1 - 1), p2: Math.max(0, state.locks.p2 - 1) };
  let next: PotatoState = { ...state, tick: state.tick + 1, fuse, locks };
  if (state.flight !== null) {
    const left = state.flight.left - 1;
    next =
      left > 0
        ? { ...next, flight: { ...state.flight, left } }
        : {
            ...next,
            holder: state.flight.to,
            flight: null,
            meter: newMeter(state.passes, rng),
          };
  } else {
    const { meter } = state;
    next = { ...next, meter: { ...meter, phase: (meter.phase + 1) % meter.period } };
  }
  // The potato blows where it is: with the seat holding it, or the one it was thrown to.
  const holder = next.holder ?? next.flight?.to ?? null;
  return fuse <= 0 && holder !== null ? { ...next, loser: holder } : next;
};

/** The seat not holding the potato when the fuse ends scores the round. */
export const outcome = (state: PotatoState): RoundOutcome | null =>
  state.loser === null ? null : { winner: otherSeat(state.loser) };

export const legalActions = (state: PotatoState, seat: Seat): readonly ThrowAction[] =>
  isLegal(state, seat, { type: "throw" }) ? [{ type: "throw" }] : [];

export const heatOf = (fuse: number): Heat =>
  fuse > HOT_BELOW_TICKS ? "warm" : fuse > FLAMING_BELOW_TICKS ? "hot" : "flaming";

/** The meter, the heat level and the lockouts are public. The remaining fuse is never in the view. */
export const view = (state: PotatoState, seat: Seat): PotatoView => ({
  you: seat,
  tick: state.tick,
  holder: state.holder,
  flight: state.flight,
  meter: state.holder === null ? null : meterView(state.meter),
  heat: heatOf(state.fuse),
  locks: state.locks,
  passes: state.passes,
  throws: state.throws,
  exploded: state.loser !== null,
});
