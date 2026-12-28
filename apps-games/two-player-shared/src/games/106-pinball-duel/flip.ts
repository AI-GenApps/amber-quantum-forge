import type { GestureSink, Seat } from "@web-games/two-player-core";
import type { FlipSide, PinballAction } from "@web-games/two-player-core/games/106-pinball-duel";
import { type Zone, zoneAt } from "./frame";

const SIDES: readonly FlipSide[] = ["left", "right"];

const sidesOf = (zone: Zone): readonly FlipSide[] => (zone === "both" ? SIDES : [zone]);

export interface FlipSink {
  readonly sink: GestureSink;
  /** Sends the raised flippers again for fingers still down: they count once play starts. */
  replay(): void;
}

/**
 * Each finger raises the flipper under it the moment it lands (no waiting for lift) and lowers it
 * when it lifts: the left half, the right half, or both from the centre strip. Two fingers may
 * hold the same flipper; it drops when the last one lifts. Touches arrive in the seat's own
 * upright frame, so the top seat's left is its own left.
 */
export const makeFlipSink = (
  submit: (action: PinballAction) => boolean,
  seat: Seat,
  width: () => number,
  strip: number,
): FlipSink => {
  const fingers = new Map<number, readonly FlipSide[]>();
  const holding = (side: FlipSide): number =>
    [...fingers.values()].filter((sides) => sides.includes(side)).length;
  const send = (side: FlipSide, down: boolean): void => {
    submit({ type: "flip", seat, side, down });
  };
  const lift = (id: number): void => {
    const sides = fingers.get(id);
    if (!sides) return;
    fingers.delete(id);
    for (const side of sides) if (holding(side) === 0) send(side, false);
  };
  return {
    sink: {
      down(id, point) {
        if (fingers.has(id)) return;
        const sides = sidesOf(zoneAt(point.x, width(), strip));
        const fresh = sides.filter((side) => holding(side) === 0);
        fingers.set(id, sides);
        for (const side of fresh) send(side, true);
      },
      move() {},
      up: lift,
      cancel: lift,
    },
    replay() {
      for (const side of SIDES) if (holding(side) > 0) send(side, true);
    },
  };
};
