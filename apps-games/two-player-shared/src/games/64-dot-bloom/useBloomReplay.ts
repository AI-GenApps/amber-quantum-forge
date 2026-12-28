import type { BloomView } from "@web-games/two-player-core/games/64-dot-bloom";
import { useEffect, useRef, useState } from "preact/hooks";
import { buildFrames, type Frame, type Picture, pictureOf } from "./replay";

/** Time each burst wave stays on screen. */
export const WAVE_MS = 250;

export interface Replay {
  /** The board to draw: the real one, or a step of the chain reaction. */
  picture: Picture;
  /** Cells bursting in the step on show. */
  burst: readonly number[];
  /** Index of the wave on show, or null when the real board is shown. */
  wave: number | null;
  /** True while a chain reaction plays: touches are locked. */
  busy: boolean;
}

/**
 * Paces a chain reaction: the rules have already resolved the whole move, this shows the board
 * wave by wave, then the real one. A move that arrives while one still plays replaces it. With
 * reduced motion the real board shows at once.
 */
export function useBloomReplay(view: BloomView, reducedMotion: boolean): Replay {
  const previous = useRef<Picture>(pictureOf(view));
  const handled = useRef(view.moves);
  const [step, setStep] = useState<number | null>(null);
  // The frames of a move are built once, from the board as it was before the move.
  const cache = useRef<{ moves: number; reduced: boolean; frames: Frame[] }>({
    moves: view.moves,
    reduced: reducedMotion,
    frames: [],
  });
  if (cache.current.moves !== view.moves || cache.current.reduced !== reducedMotion) {
    cache.current = {
      moves: view.moves,
      reduced: reducedMotion,
      frames: reducedMotion || view.moves === 0 ? [] : buildFrames(previous.current, view),
    };
  }
  const { frames } = cache.current;
  const fresh = frames.length > 0 && handled.current !== view.moves;
  const live = useRef({ view, frames });
  live.current = { view, frames };

  useEffect(() => {
    previous.current = pictureOf(live.current.view);
    if (handled.current === view.moves) return undefined;
    handled.current = view.moves;
    const count = live.current.frames.length;
    if (count === 0) {
      setStep(null);
      return undefined;
    }
    let at = 0;
    setStep(0);
    const timer = setInterval(() => {
      at += 1;
      if (at >= count) {
        clearInterval(timer);
        setStep(null);
      } else {
        setStep(at);
      }
    }, WAVE_MS);
    return () => clearInterval(timer);
  }, [view.moves]);

  const index = fresh ? 0 : step !== null && step < frames.length ? step : null;
  const frame = index === null ? null : (frames[index] ?? null);
  return {
    picture: frame ?? pictureOf(view),
    burst: frame?.burst ?? [],
    wave: index,
    busy: frame !== null,
  };
}
