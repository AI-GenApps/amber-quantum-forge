import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  type CashAction,
  HALF,
  HEIGHT,
  WIDTH,
} from "@web-games/two-player-core/games/105-cash-grab";
import { type TableFrame, toTable } from "./frame";

/**
 * The seat's touches as Cash Grab inputs: each finger the core accepted is tracked by pointer id,
 * (the set outlives a re-layout), so moves and lifts are only sent for fingers the core knows. A finger that lands where the
 * rules refuse it (the rival's half, a third finger) is ignored for its whole life.
 */
export const makeCashSink = (
  frame: TableFrame,
  submit: (action: CashAction) => boolean,
  live: Set<number>,
  onDown?: (point: Point) => void,
  online = false,
): GestureSink => {
  const at = (point: Point): Point => toTable(frame, point);
  const lift = (id: number): void => {
    if (!live.delete(id)) return;
    submit({ type: "up", id });
  };
  return {
    down(id, point) {
      const target = at(point);
      if (online && (target.x < 0 || target.x > WIDTH || target.y <= HALF || target.y > HEIGHT))
        return;
      if (!submit({ type: "down", id, x: target.x, y: target.y })) return;
      live.add(id);
      onDown?.(point);
    },
    move(id, point) {
      if (!live.has(id)) return;
      const target = at(point);
      submit({ type: "move", id, x: target.x, y: target.y });
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};
