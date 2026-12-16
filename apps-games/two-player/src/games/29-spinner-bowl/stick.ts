import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";

export interface StickHandlers {
  /** The stick vector in the seat's own frame: x right, y toward the far side of the seat. */
  steer(x: number, y: number): void;
  release(): void;
  /** Where the stick was planted (null when lifted), for drawing the base. */
  plant(at: Point | null): void;
}

const round2 = (value: number): number => Math.round(value * 100) / 100 + 0;

/**
 * A floating stick for one seat: planted where the first finger lands, tilted by how far it drags.
 * A second finger in the same seat is ignored. The joystick reports screen y (down is positive),
 * the core wants "toward the far side" (up is positive), so y is flipped here.
 */
export const makeStickSink = (radius: number, handlers: StickHandlers): GestureSink => {
  const stick = createJoystick({ radius });
  let last = { x: 0, y: 0 };
  const send = (force: boolean): void => {
    const value = stick.value();
    const x = round2(value.x);
    const y = round2(-value.y);
    if (!force && x === last.x && y === last.y) return;
    last = { x, y };
    handlers.steer(x, y);
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    last = { x: 0, y: 0 };
    handlers.plant(null);
    handlers.release();
  };
  return {
    down(id, point, time) {
      if (stick.pointerId() !== null) return;
      stick.down(id, point, time);
      handlers.plant(point);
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
