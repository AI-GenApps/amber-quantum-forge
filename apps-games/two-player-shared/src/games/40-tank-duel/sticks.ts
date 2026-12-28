import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { TankAction } from "@web-games/two-player-core/games/40-tank-duel";
import { STICK_RADIUS, type StickSide, sideOf } from "./field";

/** A stick as drawn: where the thumb planted it and the tilt from -1 to 1 in screen directions. */
export interface StickDraw {
  readonly origin: Point;
  readonly tilt: Point;
}

export interface SinkOptions {
  readonly submit: (action: TankAction) => boolean;
  /** Width of the seat's region now, to tell the left half from the right. */
  readonly width: () => number;
  /** One-stick fallback: every thumb is the move stick. */
  readonly oneStick: boolean;
  readonly onDraw: (side: StickSide, draw: StickDraw | null) => void;
}

export interface TankSink {
  readonly sink: GestureSink;
  /** Sends the sticks that are held again: a thumb that stays down across a countdown still steers. */
  replay(): void;
}

const round2 = (n: number): number => Math.round(n * 100) / 100 || 0;

/**
 * Two floating sticks per seat: the thumb that lands on the left half plants the move stick, the
 * one on the right half the aim stick; each stick takes one finger and a spare finger is ignored.
 * The core's y points down the screen in the seat's own frame, the same as the joystick's.
 */
export const makeTankSink = ({ submit, width, oneStick, onDraw }: SinkOptions): TankSink => {
  const sticks = {
    move: createJoystick({ radius: STICK_RADIUS }),
    aim: createJoystick({ radius: STICK_RADIUS }),
  };
  const last: Record<StickSide, { x: number; y: number } | null> = { move: null, aim: null };
  const owner = new Map<number, StickSide>();

  const send = (side: StickSide, force: boolean): void => {
    const v = sticks[side].value();
    const next = { x: round2(v.x), y: round2(v.y) };
    const before = last[side];
    if (!force && before && before.x === next.x && before.y === next.y) return;
    last[side] = next;
    submit({ type: side, ...next });
    const origin = sticks[side].origin();
    if (origin) onDraw(side, { origin, tilt: next });
  };
  const lift = (id: number): void => {
    const side = owner.get(id);
    if (!side) return;
    owner.delete(id);
    sticks[side].up(id, { x: 0, y: 0 }, 0);
    last[side] = null;
    onDraw(side, null);
    submit({ type: "release", stick: side });
  };
  const sink: GestureSink = {
    down(id, point, time) {
      const side = sideOf(point.x, width(), oneStick);
      if (sticks[side].pointerId() !== null) return;
      owner.set(id, side);
      sticks[side].down(id, point, time);
      send(side, true);
    },
    move(id, point, time) {
      const side = owner.get(id);
      if (!side) return;
      sticks[side].move(id, point, time);
      send(side, false);
    },
    up: lift,
    cancel: lift,
  };
  return {
    sink,
    replay() {
      for (const side of ["move", "aim"] as const) {
        if (sticks[side].pointerId() !== null) send(side, true);
      }
    },
  };
};
