import type { Seat } from "@web-games/two-player-core";
import type { CrownView } from "@web-games/two-player-core/games/53-crown-chase";
import { useEffect, useRef } from "preact/hooks";
import type { Feel } from "../../feel";
import { type Frame, toPixels } from "./frame";

/** Sound, buzz and sparks for this seat's own side of a crown change: you take it, or you lose it. */
export function useCrownFeel(seat: Seat, view: CrownView, frame: Frame, feel: Feel, on: boolean) {
  const before = useRef<"you" | "rival" | null | undefined>(undefined);
  const holder = view.crown.holder;
  const here = toPixels(frame, view.me);
  const at = useRef(here);
  at.current = here;
  useEffect(() => {
    const prev = before.current;
    before.current = holder;
    if (!on || prev === undefined || prev === holder) return;
    const place = { seat, x: at.current.x, y: at.current.y };
    if (holder === "you") feel.emit(prev === "rival" ? "score" : "tap", place);
    else if (prev === "you" && holder === "rival") feel.emit("hit", place);
  }, [seat, holder, feel, on]);
}
