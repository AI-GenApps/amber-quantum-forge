import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { BumperAction } from "@web-games/two-player-core/games/104-bumper-arena";
import { STICK_RADIUS } from "./field";

/** The stick as drawn: where the thumb planted it and the tilt from -1 to 1 in screen directions. */
export interface StickDraw {
  readonly origin: Point;
  readonly tilt: Point;
}

export interface BumperSink {
  readonly sink: GestureSink;
  /** Sends the stick again if a thumb is down: it still steers once the countdown ends. */
  replay(): void;
}

const round2 = (n: number): number => Math.round(n * 100) / 100 || 0;

/**
 * One floating stick per seat: the thumb plants it where it lands, dragging tilts it, lifting
 * releases it. The core's y points down the screen in the seat's own frame, the same as the
 * joystick's, so the stick goes to the core as it is. A second finger in the seat is ignored.
 */
export const makeBumperSink = (
  submit: (action: BumperAction) => boolean,
  onDraw: (draw: StickDraw | null) => void,
): BumperSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last: { x: number; y: number } | null = null;
  const send = (force: boolean): void => {
    const v = stick.value();
    const next = { x: round2(v.x), y: round2(v.y) };
    if (!force && last && last.x === next.x && last.y === next.y) return;
    last = next;
    submit({ type: "steer", ...next });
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
