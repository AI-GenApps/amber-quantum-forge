import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  CUE_ID,
  type PoolAction,
  type PoolView,
  PULL_MAX,
} from "@web-games/two-player-core/games/36-pool-8";
import { GRAB_PX, onCloth, type TableFrame, toPixel, toTable } from "./field";

export interface PoolNow {
  readonly view: PoolView;
  readonly frame: TableFrame;
}

type Hold = { readonly id: number; readonly mode: "place" | "pull"; readonly anchor: Point };

/** The pull from the press point to the finger, in table units, never longer than a full-power pull. */
export const pullOf = (frame: TableFrame, anchor: Point, finger: Point): Point => {
  const dx = (finger.x - anchor.x) / frame.scale;
  const dy = (finger.y - anchor.y) / frame.scale;
  const length = Math.hypot(dx, dy);
  const k = length > PULL_MAX ? PULL_MAX / length : 1;
  return { x: dx * k, y: dy * k };
};

/**
 * One finger per seat, as the rules say. With the cue ball in hand any press puts the ball under
 * the finger and dragging carries it; lifting sets it. Otherwise a press on the cue ball starts a
 * pull, dragging stretches it (the shot flies the other way) and lifting shoots; a pull that is
 * too short is dropped by the core. A second finger waits.
 */
export const makePoolSink = (
  now: () => PoolNow,
  submit: (action: PoolAction) => boolean,
): GestureSink => {
  let hold: Hold | null = null;
  const place = (finger: Point): void => {
    const { frame } = now();
    const spot = onCloth(toTable(frame, finger));
    submit({ type: "place", x: spot.x, y: spot.y });
  };
  const pull = (finger: Point, anchor: Point): void => {
    const { frame } = now();
    const p = pullOf(frame, anchor, finger);
    submit({ type: "aim", dx: p.x, dy: p.y });
  };
  const track = (id: number, finger: Point): void => {
    if (!hold || hold.id !== id) return;
    if (hold.mode === "place") place(finger);
    else pull(finger, hold.anchor);
  };
  return {
    down(id, point) {
      if (hold) return;
      const { view, frame } = now();
      if (!view.yourTurn) return;
      if (view.stage === "place") {
        hold = { id, mode: "place", anchor: point };
        place(point);
        return;
      }
      if (view.stage !== "aim") return;
      const cue = view.balls.find((ball) => ball.id === CUE_ID && !ball.potted);
      if (!cue) return;
      const at = toPixel(frame, cue);
      if (Math.hypot(point.x - at.x, point.y - at.y) > GRAB_PX) return;
      hold = { id, mode: "pull", anchor: point };
    },
    move(id, point) {
      track(id, point);
    },
    up(id, point) {
      if (!hold || hold.id !== id) return;
      track(id, point);
      hold = null;
      submit({ type: "release" });
    },
    cancel(id) {
      if (!hold || hold.id !== id) return;
      const mode = hold.mode;
      hold = null;
      if (mode === "pull") submit({ type: "cancel" });
    },
  };
};
