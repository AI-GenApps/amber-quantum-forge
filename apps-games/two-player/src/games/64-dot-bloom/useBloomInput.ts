import type { GestureSink } from "@web-games/two-player-core";
import type { BloomAction } from "@web-games/two-player-core/games/64-dot-bloom";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type BloomLayout, cellAtPoint } from "./geometry";

export interface BloomInput {
  layout: BloomLayout;
  /** Cells this seat owns, or an empty list when it may not tap. */
  own: ReadonlySet<number>;
  enabled: boolean;
  submit(action: BloomAction): boolean;
  /** A tap on a cell that is not the seat's own. */
  onRefused?(cell: number): void;
}

export const REFUSE_MS = 320;

/** One finger per seat: a tap that starts and ends on the same cell. Own cells grow; others shake. */
export function useBloomInput(input: BloomInput): {
  sink: GestureSink | null;
  refused: number | null;
} {
  const [refused, setRefused] = useState<number | null>(null);
  const live = useRef(input);
  live.current = input;
  const { enabled } = input;

  useEffect(() => {
    if (refused === null) return undefined;
    const timer = setTimeout(() => setRefused(null), REFUSE_MS);
    return () => clearTimeout(timer);
  }, [refused]);

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    let down: number | null = null;
    return {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        down = cellAtPoint(live.current.layout, point);
      },
      move() {},
      up(id, point) {
        if (id !== finger) return;
        finger = null;
        const cell = cellAtPoint(live.current.layout, point);
        const started = down;
        down = null;
        if (cell === null || cell !== started) return;
        if (live.current.own.has(cell)) {
          live.current.submit({ cell });
        } else {
          setRefused(cell);
          live.current.onRefused?.(cell);
        }
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        down = null;
      },
    };
  }, [enabled]);

  return { sink, refused: enabled ? refused : null };
}
