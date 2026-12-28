import type { Seat } from "@web-games/two-player-core";
import { EDGE_Y, type FrogFliesView } from "@web-games/two-player-core/games/51-frog-flies";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, toPixels } from "./frame";

/** Sound, buzz and sparks for this seat's own shots, points, misses and stuns. */
export function useFrogFeel(
  seat: Seat,
  view: FrogFliesView,
  frame: Frame,
  feel: Feel,
  on: boolean,
) {
  const seen = useRef<{ phase: string; mine: number; rival: number; stun: number } | null>(null);
  useEffect(() => {
    const next = {
      phase: view.me.phase,
      mine: view.points.you,
      rival: view.points.rival,
      stun: view.me.stun,
    };
    const prev = seen.current;
    seen.current = next;
    if (!on || !prev) return;
    const frog = toPixels(frame, { x: view.me.x, y: EDGE_Y.p1 });
    const tip = toPixels(frame, view.me.tip);
    if (prev.phase === "idle" && next.phase === "out") feel.emit("tap", { seat, ...frog });
    if (next.stun > 0 && prev.stun === 0) feel.emit("hit", { seat, ...frog });
    else if (next.mine > prev.mine) feel.emit("score", { seat, ...tip });
    else if (next.rival > prev.rival) feel.emit("miss");
  }, [seat, view, frame, feel, on]);
}
