import type { Seat } from "@web-games/two-player-core";
import type { StampedeView } from "@web-games/two-player-core/games/93-stampede";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { CANVAS } from "./frame";

/** Sound, buzz and sparks when this seat's own runner is hit. */
export function useStampedeFeel(seat: Seat, view: StampedeView, feel: Feel): void {
  const alive = view.runners[seat].alive;
  const was = useRef(true);
  useEffect(() => {
    if (was.current && !alive) feel.emit("hit", { seat, x: CANVAS.width / 2, y: 200 });
    was.current = alive;
  }, [seat, alive, feel]);
}
