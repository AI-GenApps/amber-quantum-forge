import type { GestureSink } from "@web-games/two-player-core";
import { useMemo, useRef } from "preact/hooks";
import { useSeatSink } from "../../input";
import { type AqLayout, positionAt } from "./layout";

/**
 * Lets a seat tap cards on the grid through the shared seat input: a tap counts when the finger
 * lifts on the card it landed on. Pass `enabled` false for a seat that takes no card taps.
 *
 * The sink must stay the same object while a finger is down: the seat re-renders (a bot move, a
 * tick, a status change) and a fresh sink would forget the finger and drop its lift. The layout
 * and the callback are read through a ref for that reason; only `enabled` rebuilds the sink.
 */
export const useCardTaps = (
  enabled: boolean,
  layout: AqLayout,
  onCard: (position: number) => void,
): void => {
  const latest = useRef({ layout, onCard });
  latest.current = { layout, onCard };
  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let landed: number | null = null;
    return {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        landed = positionAt(latest.current.layout, point);
      },
      move: () => undefined,
      up(id, point) {
        if (id !== finger) return;
        const start = landed;
        finger = null;
        landed = null;
        if (start !== null && positionAt(latest.current.layout, point) === start) {
          latest.current.onCard(start);
        }
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        landed = null;
      },
    };
  }, [enabled]);
  useSeatSink(sink);
};
