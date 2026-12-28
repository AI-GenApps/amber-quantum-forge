import type { GestureSink, Point } from "@web-games/two-player-core";
import type { NimAction } from "@web-games/two-player-core/games/55-bubble-nim";
import { useMemo, useRef, useState } from "preact/hooks";
import { bubbleAt, COLUMNS, columnNear, leftRow, type NimLayout, pendingRun } from "./geometry";

export interface NimInput {
  pressed: readonly boolean[];
  layout: NimLayout;
  enabled: boolean;
  submit(action: NimAction): boolean;
}

/** Press a bubble and slide along its row; lifting presses the lit run. A tap presses one bubble. */
export function useNimInput(input: NimInput): {
  sink: GestureSink | null;
  pending: NimAction | null;
} {
  const [pending, setPending] = useState<NimAction | null>(null);
  const live = useRef(input);
  live.current = input;
  const { enabled } = input;

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let start: { row: number; column: number } | null = null;
    let run: NimAction | null = null;
    const follow = (point: Point): void => {
      if (!start) return;
      const { layout, pressed } = live.current;
      if (leftRow(layout, start.row, point.y)) {
        run = null;
      } else {
        const { from, to } = pendingRun(
          pressed,
          start.row,
          start.column,
          columnNear(layout, point.x),
        );
        run = { row: start.row, from, to };
      }
      setPending(run);
    };
    const reset = (): void => {
      finger = null;
      start = null;
      run = null;
      setPending(null);
    };
    return {
      down(id, point) {
        if (finger !== null) return;
        const { layout, pressed } = live.current;
        const bubble = bubbleAt(layout, point);
        if (!bubble || pressed[bubble.row * COLUMNS + bubble.column]) return;
        finger = id;
        start = bubble;
        follow(point);
      },
      move(id, point) {
        if (id === finger) follow(point);
      },
      up(id, point) {
        if (id !== finger) return;
        follow(point);
        const action = run;
        reset();
        if (action) live.current.submit(action);
      },
      cancel(id) {
        if (id === finger) reset();
      },
    };
  }, [enabled]);

  return { sink, pending: enabled ? pending : null };
}
