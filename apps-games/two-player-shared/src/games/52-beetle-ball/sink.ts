import { createJoystick, type GestureSink, type Point } from "@web-games/two-player-core";
import type { BeetleAction } from "@web-games/two-player-core/games/52-beetle-ball";
import { STICK_RADIUS } from "./frame";

export interface StickSink {
  sink: GestureSink;
  /** The stick as last sent, or null while no finger is down: replayed when the countdown ends. */
  held(): { x: number; y: number } | null;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * One floating stick per seat: the finger plants it, dragging tilts it, lifting releases it. The
 * screen's y grows downward and the core's y points toward the middle of the arena, so y flips.
 * A second finger in the seat is ignored.
 */
export const makeStickSink = (
  submit: (action: BeetleAction) => boolean,
  onPlant: (at: Point | null) => void,
): StickSink => {
  const stick = createJoystick({ radius: STICK_RADIUS });
  let last: { x: number; y: number } | null = null;
  const send = (force: boolean): void => {
    const v = stick.value();
    const next = { x: round2(v.x), y: round2(-v.y) };
    if (!force && last && last.x === next.x && last.y === next.y) return;
    last = next;
    submit({ type: "steer", x: next.x, y: next.y });
  };
  const lift = (id: number): void => {
    if (stick.pointerId() !== id) return;
    stick.up(id, { x: 0, y: 0 }, 0);
    last = null;
    onPlant(null);
    submit({ type: "release" });
  };
  return {
    held: () => (stick.pointerId() === null ? null : last),
    sink: {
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
      up: lift,
      cancel: lift,
    },
  };
};
