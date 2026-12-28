import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { CarAction } from "@web-games/two-player-core/games/39-circuit-cars";
import { STICK_RADIUS } from "./field";

/** The stick as drawn: where the thumb planted it and the tilt in screen directions, -1 to 1. */
export interface StickDraw {
  readonly origin: Point;
  readonly tilt: Point;
}

export interface CarSink {
  readonly sink: GestureSink;
  /** Sends the stick again if a thumb is down: it still steers once the race starts. */
  replay(): void;
}

const round2 = (n: number): number => Math.round(n * 100) / 100 || 0;

/**
 * One floating stick per seat. The seat's frame has y down the screen, the core wants y toward
 * the far side of the seat's half (up the screen), so the stick's y is flipped on the way out.
 * Lifting the thumb sends `release` and the car brakes. A second finger in the seat is ignored.
 */
export const makeCarSink = (
  submit: (action: CarAction) => boolean,
  onDraw: (draw: StickDraw | null) => void,
): CarSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last: Point | null = null;
  const send = (force: boolean): void => {
    const v = stick.value();
    const next = { x: round2(v.x), y: round2(v.y) };
    if (!force && last && last.x === next.x && last.y === next.y) return;
    last = next;
    submit({ type: "steer", x: next.x, y: round2(0 - next.y) });
    const origin = stick.origin();
    if (origin) onDraw({ origin, tilt: next });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    last = null;
    onDraw(null);
    submit({ type: "release" });
  };
  return {
    sink: {
      down(id, point, time) {
        if (stick.pointerId() !== null) return;
        stick.down(id, point, time);
        send(true);
      },
      move(id, point, time) {
        if (stick.pointerId() !== id) return;
        stick.move(id, point, time);
        send(false);
      },
      up: lift,
      cancel: lift,
    },
    replay() {
      if (stick.pointerId() !== null) send(true);
    },
  };
};
