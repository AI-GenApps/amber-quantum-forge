import type { ShutView } from "@web-games/two-player-core/games/92-shut-the-box";
import { useEffect, useState } from "preact/hooks";

/** The dice tumble for this long after a roll. */
export const TUMBLE_MS = 600;
/** After a roll that cannot be made, the next seat waits this long so the roll can be read. */
export const STUCK_HOLD_MS = 1200;

/**
 * Timing that belongs to the view, not the rules: the tumble after each roll, and the pause that
 * keeps a stuck roll on screen. Every roll makes a new `dice` tuple, so it is the trigger.
 */
export function useRollFx(view: ShutView, reducedMotion: boolean) {
  const [tumbling, setTumbling] = useState(false);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (view.dice === null) return undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (!reducedMotion) {
      setTumbling(true);
      timers.push(setTimeout(() => setTumbling(false), TUMBLE_MS));
    }
    if (view.stuck) {
      setHeld(true);
      timers.push(setTimeout(() => setHeld(false), STUCK_HOLD_MS));
    }
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [view.dice, view.stuck, reducedMotion]);
  return { tumbling, held };
}
