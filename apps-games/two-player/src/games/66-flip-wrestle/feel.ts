import type { Seat } from "@web-games/two-player-core";
import type { FlipView } from "@web-games/two-player-core/games/66-flip-wrestle";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, toPixel } from "./frame";

/** A jump in lean this big in one step is a shove or a clash. */
const SHOVE = 12;

/**
 * Sounds and sparks for one seat: its own hop leaving the mat, and a shove or clash (the first
 * seat reports those for both, so nothing sounds twice).
 */
export function useFlipFeel({
  seat,
  view,
  feel,
  frame,
  voiceHop,
  reportsHits,
}: {
  seat: Seat;
  view: FlipView;
  feel: Feel;
  frame: Frame;
  voiceHop: boolean;
  reportsHits: boolean;
}): void {
  const before = useRef<FlipView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) return;
    if (voiceHop && last.me.hop === 0 && view.me.hop > 0) {
      feel.emit("tap", { seat, ...toPixel(frame, view.me.x, 8) });
    }
    if (!reportsHits) return;
    const jumped = Math.abs(view.me.lean - last.me.lean) >= SHOVE;
    const bumped = Math.abs(view.rival.lean - last.rival.lean) >= SHOVE;
    if (jumped || bumped) {
      const at = toPixel(frame, (view.me.x + view.rival.x) / 2, 12);
      feel.emit("hit", { seat, ...at });
    }
  }, [seat, view, feel, frame, voiceHop, reportsHits]);
}
