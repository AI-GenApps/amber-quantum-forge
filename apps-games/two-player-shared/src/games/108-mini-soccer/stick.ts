import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { SoccerAction } from "@web-games/two-player-core/games/108-mini-soccer";
import { STICK_RADIUS, stickToSteer } from "./frame";

/** The stick as drawn: where the thumb planted it, and the tilt from -1 to 1 on screen. */
export interface StickDraw {
  readonly origin: Point;
  readonly tilt: Point;
}

export interface SoccerSink {
  readonly sink: GestureSink;
  /** Sends the stick again if a thumb is down: it still steers once the countdown ends. */
  replay(): void;
}

/**
 * One floating stick per seat: the thumb plants it where it lands, dragging tilts it (full run at
 * `STICK_RADIUS` pixels), lifting releases it. A second finger in the seat is ignored.
 */
export const makeSoccerSink = (
  submit: (action: SoccerAction) => boolean,
  seat: "p1" | "p2",
  onStick: (draw: StickDraw | null) => void,
): SoccerSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last: Point | null = null;
  const send = (force: boolean): void => {
    const steer = stickToSteer(stick.value());
    if (!force && last && steer.x === last.x && steer.y === last.y) return;
    last = steer;
    submit({ type: "steer", seat, ...steer });
    const origin = stick.origin();
    if (origin) onStick({ origin, tilt: { x: steer.x, y: -steer.y } });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    last = null;
    onStick(null);
    submit({ type: "release", seat });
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
