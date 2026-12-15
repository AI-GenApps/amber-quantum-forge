import { otherSeat, type PerSeat, SEATS, type Seat } from "../../match/seats";
import type { FlipperSweep } from "./ball";
import { HOLD_LIMIT_TICKS, LOWER_STEP, RAISE_STEP } from "./constants";
import { fromWorld } from "./frame";
import { ownFlipper } from "./table";
import type { FlipperPair, FlipperState, FlipperView, FlipSide, PinballView } from "./types";

export const SIDES: readonly FlipSide[] = ["left", "right"];

export const restingFlipper: FlipperState = { lift: 0, down: false, held: 0, locked: false };

export const restingPair = (): FlipperPair => ({ left: restingFlipper, right: restingFlipper });

/** A finger goes down on, or lifts off, one flipper's zone. */
export const setFinger = (flipper: FlipperState, down: boolean): FlipperState =>
  flipper.down === down ? flipper : { ...flipper, down, held: 0, locked: false };

/** One step of one flipper: it rises while a finger holds it (up to the hold limit), else drops. */
export const stepFlipper = (flipper: FlipperState): FlipperState => {
  const rising = flipper.down && !flipper.locked;
  const lift = rising
    ? Math.min(1, flipper.lift + RAISE_STEP)
    : Math.max(0, flipper.lift - LOWER_STEP);
  const held = flipper.down ? flipper.held + 1 : 0;
  const locked = flipper.locked || (flipper.down && held >= HOLD_LIMIT_TICKS);
  return { ...flipper, lift, held, locked };
};

/** Steps both seats' flippers and says how each lift moved, for the ball to sweep against. */
export const stepFlippers = (
  flippers: PerSeat<FlipperPair>,
): { flippers: PerSeat<FlipperPair>; sweeps: readonly FlipperSweep[] } => {
  const sweeps: FlipperSweep[] = [];
  const next = {} as Record<Seat, FlipperPair>;
  for (const seat of SEATS) {
    const pair = {} as Record<FlipSide, FlipperState>;
    for (const side of SIDES) {
      const before = flippers[seat][side];
      pair[side] = stepFlipper(before);
      sweeps.push({ seat, side, from: before.lift, to: pair[side].lift });
    }
    next[seat] = pair;
  }
  return { flippers: next, sweeps };
};

const flipperView = (
  flipper: FlipperState,
  side: FlipSide,
  frame: (point: { x: number; y: number }) => { x: number; y: number },
): FlipperView => {
  const seg = ownFlipper(side, flipper.lift);
  return {
    lift: flipper.lift,
    down: flipper.down,
    pivot: frame({ x: seg.px, y: seg.py }),
    tip: frame({ x: seg.tx, y: seg.ty }),
  };
};

/** A seat's flippers in its own frame; the rival's are turned half a turn into the viewer's frame. */
export const flipperViews = (
  flippers: PerSeat<FlipperPair>,
  viewer: Seat,
): Pick<PinballView, "own" | "rival"> => {
  const same = (point: { x: number; y: number }) => point;
  const turned = (point: { x: number; y: number }) => fromWorld("p2", point);
  const rival = flippers[otherSeat(viewer)];
  const own = flippers[viewer];
  return {
    own: {
      left: flipperView(own.left, "left", same),
      right: flipperView(own.right, "right", same),
    },
    rival: {
      left: flipperView(rival.left, "left", turned),
      right: flipperView(rival.right, "right", turned),
    },
  };
};
