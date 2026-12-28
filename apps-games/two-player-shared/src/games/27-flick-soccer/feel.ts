import type { Point, Seat } from "@web-games/two-player-core";
import type { FlickView } from "@web-games/two-player-core/games/27-flick-soccer";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, pitchToPixel } from "./geometry";

/** A change of ball velocity this big between two renders is a bounce off a board or a disc. */
const BUMP = 45;
/** Fewest steps between two bump sounds. */
const BUMP_GAP = 6;

interface Heard {
  readonly view: FlickView;
  bumpAt: number;
}

/**
 * Sounds and sparks for one seat: the flick, a goal, a bounce of the ball. One seat voices each
 * event (the one whose turn it is, or the player's seat against the bot) so nothing sounds twice.
 */
export function useFlickFeel({
  seat,
  view,
  feel,
  frame,
  voice,
}: {
  seat: Seat;
  view: FlickView;
  feel: Feel;
  frame: Frame;
  voice: boolean;
}): void {
  const heard = useRef<Heard>({ view, bumpAt: -BUMP_GAP });
  useEffect(() => {
    const was = heard.current;
    const here = (at: Point) => ({ seat, ...pitchToPixel(frame, at) });
    heard.current = { view, bumpAt: was.bumpAt };
    if (!voice || view.tick < was.view.tick) return;
    const launched = was.view.phase === "aim" && view.phase === "slide";
    if (launched && view.lastFlick) {
      const own = view.lastFlick.seat === seat;
      const piece = (own ? view.me : view.rival)[view.lastFlick.disc];
      if (piece) feel.emit("tap", here(piece));
    }
    if (was.view.scored === null && view.scored !== null) {
      feel.emit("score", here(view.ball));
      return;
    }
    if (view.phase !== "slide" || view.tick - was.bumpAt < BUMP_GAP) return;
    const change = Math.hypot(view.ball.vx - was.view.ball.vx, view.ball.vy - was.view.ball.vy);
    if (change > BUMP) {
      heard.current.bumpAt = view.tick;
      feel.emit("hit", here(view.ball));
    }
  }, [view, seat, feel, frame, voice]);
}
