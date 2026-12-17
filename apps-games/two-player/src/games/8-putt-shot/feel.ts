import type { PuttView } from "@web-games/two-player-core/games/8-putt-shot";
import { useEffect, useRef } from "preact/hooks";
import type { Feel, FeelEvent } from "../../feel";
import type { Pt } from "./frame";

export interface FeelNow {
  readonly seat: "p1" | "p2";
  readonly isBot: boolean;
  readonly mode: "friend" | "bot";
  readonly feel: Feel;
  /** Seat pixel of a picture point, or null before the picture is placed. */
  readonly toSeat: (point: Pt) => Pt | null;
  /** Picture point where the shot that just ended finished. */
  readonly spotOf: (view: PuttView) => Pt | null;
}

/**
 * One sound and a few sparks for each shot that ends: a cheer when it drops, a hit when it lips
 * out, a miss when it leaves the course, a tap when it comes to rest. Only the shooter's seat
 * plays it (the player's seat when the bot shot), so the two seats never double up.
 */
export const usePuttFeel = (view: PuttView, now: { current: FeelNow }): void => {
  const seen = useRef(view.last);
  useEffect(() => {
    const last = view.last;
    if (last === seen.current) return;
    seen.current = last;
    if (!last) return;
    const mine = now.current;
    const shooterIsMe = last.seat === mine.seat;
    if (mine.isBot || (!shooterIsMe && mine.mode !== "bot")) return;
    const event: FeelEvent =
      last.end === "holed" ? "score" : last.lip ? "hit" : last.end === "rest" ? "tap" : "miss";
    const spot = mine.spotOf(view);
    const at = spot ? mine.toSeat(spot) : null;
    mine.feel.emit(event, at ? { seat: mine.seat, ...at } : undefined);
  }, [view, now]);
};
