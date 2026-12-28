import type { MancalaView } from "@web-games/two-player-core/games/58-mancala";
import { useEffect, useRef, useState } from "preact/hooks";
import { type Frame, settled, snapshotOf, sowFrames, stepDelay } from "./sowing";

/**
 * What the board shows. The core resolves a whole move at once; this plays it back stone by stone
 * (unless motion is reduced) and reports `busy` while it runs, so touches wait for the last stone.
 */
export const useSowing = (
  view: MancalaView,
  still: boolean,
): { readonly shown: Frame; readonly busy: boolean } => {
  const [frame, setFrame] = useState<Frame>(() => settled(view));
  const latest = useRef(view);
  latest.current = view;
  const truth = useRef(snapshotOf(view));
  const first = useRef(true);
  const reduced = useRef(still);
  reduced.current = still;
  // The move object changes exactly once per move; the rest of the view follows from it.
  const move = view.last;

  useEffect(() => {
    const before = truth.current;
    const current = latest.current;
    const after = snapshotOf(current);
    truth.current = after;
    if (first.current) {
      first.current = false;
      return undefined;
    }
    if (move === null || reduced.current) {
      setFrame(settled(current));
      return undefined;
    }
    const frames = sowFrames(before, move, after);
    const delay = stepDelay(frames.length);
    let at = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const advance = (): void => {
      setFrame(frames[at] as Frame);
      at += 1;
      if (at < frames.length) timer = setTimeout(advance, delay);
    };
    advance();
    return () => clearTimeout(timer);
  }, [move]);

  if (still) return { shown: settled(view), busy: false };
  const stale = frame.of !== move;
  return { shown: frame, busy: stale || frame.moving };
};
