import type { GestureSink } from "@web-games/two-player-core";
import type { FrogAction } from "@web-games/two-player-core/games/51-frog-flies";
import { type Frame, meadowX, TAP_MS, TAP_PX } from "./frame";

export interface FrogSink {
  sink: GestureSink;
  /** The slide target last sent while a finger is down, else null: replayed when the countdown ends. */
  held(): number | null;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * One finger slides the frog (its x is the target); a quick tap with it, or any tap of a second
 * finger, shoots. A tap snaps the target back to where the frog is, so the shot goes from where it
 * sits. The seat's points are already in its own upright frame.
 */
export const makeFrogSink = (
  frame: Frame,
  submit: (action: FrogAction) => boolean,
  frogX: () => number,
  onTouch: (down: boolean) => void,
): FrogSink => {
  let slider: number | null = null;
  let start = { x: 0, y: 0, time: 0 };
  let last: number | null = null;
  const slide = (pixelX: number): void => {
    const x = round1(meadowX(frame, pixelX));
    if (x === last) return;
    last = x;
    submit({ type: "slide", x });
  };
  const release = (id: number, tap: boolean, x: number, y: number, time: number): void => {
    if (slider !== id) return;
    slider = null;
    last = null;
    onTouch(false);
    const quick = time - start.time <= TAP_MS && Math.hypot(x - start.x, y - start.y) <= TAP_PX;
    if (!tap || !quick) return;
    submit({ type: "slide", x: frogX() });
    submit({ type: "shoot" });
  };
  return {
    held: () => (slider === null ? null : last),
    sink: {
      down(id, point, time) {
        if (slider !== null) {
          submit({ type: "shoot" });
          return;
        }
        slider = id;
        start = { x: point.x, y: point.y, time };
        onTouch(true);
        slide(point.x);
      },
      move(id, point) {
        if (slider === id) slide(point.x);
      },
      up: (id, point, time) => release(id, true, point.x, point.y, time),
      cancel: (id) => release(id, false, 0, 0, 0),
    },
  };
};
