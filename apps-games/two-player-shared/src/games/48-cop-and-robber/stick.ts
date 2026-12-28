import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { ChaseAction } from "@web-games/two-player-core/games/48-cop-and-robber";
import { STICK_RADIUS, stickToSteer } from "./frame";

/** A floating stick as drawn: where the thumb planted it, and the tilt from -1 to 1 on screen. */
export interface StickDraw {
  readonly origin: Point;
  readonly tilt: Point;
}

/**
 * One finger per seat steers: down anywhere plants the stick, dragging tilts it (full speed at
 * `STICK_RADIUS` pixels), lifting releases. A second finger is ignored.
 */
export const makeStickSink = (
  submit: (action: ChaseAction) => boolean,
  onStick: (draw: StickDraw | null) => void,
  onPlant: (at: Point) => void,
): GestureSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last = { x: 0, y: 0 };
  const send = (force: boolean): void => {
    const steer = stickToSteer(stick.value());
    if (!force && steer.x === last.x && steer.y === last.y) return;
    last = steer;
    submit({ type: "steer", ...steer });
    const origin = stick.origin();
    if (origin) onStick({ origin, tilt: { x: steer.x, y: -steer.y } });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    onStick(null);
    last = { x: 0, y: 0 };
    submit({ type: "release" });
  };
  return {
    down(id, point, time) {
      if (stick.pointerId() !== null) return;
      stick.down(id, point, time);
      onPlant(point);
      send(true);
    },
    move(id, point, time) {
      if (stick.pointerId() !== id) return;
      stick.move(id, point, time);
      send(false);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};
