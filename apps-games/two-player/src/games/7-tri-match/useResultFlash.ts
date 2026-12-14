import type { TriView } from "@web-games/two-player-core/games/7-tri-match";
import { useRef } from "preact/hooks";

/** The result line stays up this long after a claim ends (steps of 1/60 s). */
export const RESULT_TICKS = 100;

/** The last claim result while it is still fresh, so the line under the table can say it. */
export const useResultFlash = (view: TriView): TriView["lastResult"] => {
  const seen = useRef<TriView["lastResult"]>(null);
  const since = useRef(0);
  if (view.lastResult !== seen.current) {
    seen.current = view.lastResult;
    since.current = view.tick;
  }
  return view.lastResult !== null && view.tick - since.current < RESULT_TICKS
    ? view.lastResult
    : null;
};
