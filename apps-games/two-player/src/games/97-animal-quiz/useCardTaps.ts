import type { GestureSink } from "@web-games/two-player-core";
import { useMemo } from "preact/hooks";
import { useSeatSink } from "../../input";
import { type AqLayout, positionAt } from "./layout";

/**
 * Lets a seat tap cards on the grid through the shared seat input: a tap counts when the finger
 * lifts on the card it landed on. Pass `enabled` false for a seat that takes no card taps.
 */
export const useCardTaps = (
  enabled: boolean,
  layout: AqLayout,
  onCard: (position: number) => void,
): void => {
  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let landed: number | null = null;
    return {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        landed = positionAt(layout, point);
      },
      move: () => undefined,
      up(id, point) {
        if (id !== finger) return;
        const start = landed;
        finger = null;
        landed = null;
        if (start !== null && positionAt(layout, point) === start) onCard(start);
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        landed = null;
      },
    };
  }, [enabled, layout, onCard]);
  useSeatSink(sink);
};
