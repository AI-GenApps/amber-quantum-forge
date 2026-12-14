import type { PairFlipView } from "@web-games/two-player-core/games/35-pair-flip";
import { useEffect, useRef, useState } from "preact/hooks";

/** How long a mismatched pair stays on show and the table takes no taps (1 s). */
export const HOLD_MS = 1000;

interface Hold {
  readonly key: string;
  readonly until: number;
  /** Position to symbol index of the two cards, kept so they stay visible even if the table turns them early. */
  readonly cards: ReadonlyMap<number, number>;
}

export interface MismatchHold {
  /** Cards that must still be drawn face up, with their symbols. Empty once the second is up. */
  readonly lingering: ReadonlyMap<number, number>;
  /** True while the table takes no taps. */
  readonly blocked: boolean;
}

const NONE: MismatchHold = { lingering: new Map(), blocked: false };

/**
 * A mismatched pair stays visible for a full second whatever the speed of the next flip, and
 * the table takes no taps meanwhile. A bot that flips sooner does not shorten what the people see.
 */
export const useMismatchHold = (view: PairFlipView, now: () => number = Date.now): MismatchHold => {
  const hold = useRef<Hold | null>(null);
  const [, wake] = useState(0);
  const { mismatch } = view;
  if (mismatch) {
    const key = `${view.attempts}:${mismatch.join("-")}`;
    if (hold.current?.key !== key) {
      const cards = new Map<number, number>();
      for (const pos of mismatch) {
        const card = view.cards[pos];
        if (card && card.state === "up") cards.set(pos, card.symbol);
      }
      hold.current = { key, until: now() + HOLD_MS, cards };
    }
  }
  const current = hold.current;
  const live = current !== null && now() < current.until;
  const key = current?.key;
  const until = current?.until ?? 0;
  useEffect(() => {
    if (key === undefined) return undefined;
    const wait = until - now();
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => wake((n) => n + 1), wait + 5);
    return () => clearTimeout(timer);
  }, [key, until, now]);
  if (!live || current === null) return NONE;
  return { lingering: current.cards, blocked: true };
};
