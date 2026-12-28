import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { BallAction } from "@web-games/two-player-core/games/111-beach-ball";
import { isTap, STICK_RADIUS, stickToSteer } from "./frame";

/** A floating stick as drawn: where the thumb planted it, and the tilt from -1 to 1 on screen. */
export interface StickDraw {
  readonly origin: Point;
  readonly tilt: Point;
}

interface Touch {
  readonly from: Point;
  readonly time: number;
  travel: number;
}

/**
 * The first finger swims (a floating stick, full speed at `STICK_RADIUS` pixels); any finger that
 * lifts again within a moment without moving dashes, whether it was a second finger or the lone
 * one. A tap that was the only finger plants the stick and releases it, then dashes.
 */
export const makeSwimSink = (
  submit: (action: BallAction) => boolean,
  onStick: (draw: StickDraw | null) => void,
  onPlant: (at: Point) => void,
): GestureSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  const touches = new Map<number, Touch>();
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
      touches.set(id, { from: point, time, travel: 0 });
      if (stick.pointerId() !== null) return;
      stick.down(id, point, time);
      onPlant(point);
      send(true);
    },
    move(id, point, time) {
      const touch = touches.get(id);
      if (touch) {
        touch.travel = Math.max(
          touch.travel,
          Math.hypot(point.x - touch.from.x, point.y - touch.from.y),
        );
      }
      if (stick.pointerId() !== id) return;
      stick.move(id, point, time);
      send(false);
    },
    up(id, _point, time) {
      const touch = touches.get(id);
      touches.delete(id);
      lift(id);
      if (touch && isTap(touch.time, time, touch.travel)) {
        submit({ type: "dash" });
      }
    },
    cancel(id) {
      touches.delete(id);
      lift(id);
    },
  };
};
