import type { Seat } from "@web-games/two-player-core";
import type { CheeseView } from "@web-games/two-player-core/games/80-cheese-dash";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, toPixel } from "./frame";

/** Sound, buzz and sparks for this seat's own cheese and its own dazes; the rival seat reports its own. */
export function useCheeseFeel(seat: Seat, view: CheeseView, frame: Frame, feel: Feel): void {
  const before = useRef<CheeseView | null>(null);
  useEffect(() => {
    const prev = before.current;
    before.current = view;
    if (!prev || view.tick < prev.tick) return;
    if (view.scores[seat] > prev.scores[seat]) {
      const spot = prev.cheese ?? view.mice[seat];
      const at = toPixel(frame, seat, spot.x, spot.y);
      feel.emit("score", { seat, x: at.x, y: at.y });
    }
    if (view.mice[seat].dazed > prev.mice[seat].dazed && prev.mice[seat].dazed === 0) {
      const at = toPixel(frame, seat, view.mice[seat].x, view.mice[seat].y);
      feel.emit("hit", { seat, x: at.x, y: at.y });
    }
  }, [seat, view, frame, feel]);
}
