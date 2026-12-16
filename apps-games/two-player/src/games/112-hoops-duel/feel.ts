import type { Point, Seat } from "@web-games/two-player-core";
import type { HoopsView } from "@web-games/two-player-core/games/112-hoops-duel";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, toPixel } from "./frame";

const total = (view: HoopsView): number => view.baskets.p1 + view.baskets.p2;

/**
 * Sounds and sparks for one seat: picking the ball up, a shot leaving the hand, the first bounce
 * or rim of a shot, a basket. The first seat reports for both, so nothing sounds twice.
 */
export function useHoopsFeel({
  seat,
  view,
  feel,
  size,
  frame,
  reported,
}: {
  seat: Seat;
  view: HoopsView;
  feel: Feel;
  size: { width: number; height: number };
  frame: Frame;
  reported: boolean;
}): void {
  const before = useRef<HoopsView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!reported || !last || view.tick < last.tick) return;
    const here = (at: Point) => ({ seat, ...toPixel(size, frame, at) });
    if (total(view) > total(last)) {
      const at = view.last ?? view.ball;
      feel.emit("score", here(at));
      return;
    }
    if (last.ball.holder !== null && view.ball.holder === null) {
      feel.emit("tap", here(view.ball));
    } else if (last.ball.holder === null && view.ball.holder !== null) {
      feel.emit("tap", here(view.ball));
    } else if (last.ball.inFlight && !view.ball.inFlight && view.ball.holder === null) {
      feel.emit("hit", here(view.ball));
    }
  }, [seat, view, feel, size, frame, reported]);
}
