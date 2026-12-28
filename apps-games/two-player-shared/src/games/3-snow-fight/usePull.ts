import type { GestureSink } from "@web-games/two-player-core";
import type { SnowAction } from "@web-games/two-player-core/games/3-snow-fight";
import { useMemo, useRef } from "preact/hooks";
import { type Fit, pixelsToPull, pullZoneTop } from "./scene";

interface PullArgs {
  /** The seat may aim right now: playing, its turn, the aim stage, not a bot. */
  live: boolean;
  isBot: boolean;
  fit: Fit;
  height: number;
  submit(action: SnowAction): boolean;
}

/**
 * The pull-back gesture: press below the health strip, drag away from the rival, lift to throw.
 * The pull is the drag since the press, in arena units. Only the first finger counts, and a finger
 * that was already down when the turn changed hands does nothing.
 */
export function usePullGesture({ live, isBot, fit, height, submit }: PullArgs): GestureSink | null {
  const latest = useRef({ live, fit, height, submit });
  latest.current = { live, fit, height, submit };

  return useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let finger: number | null = null;
    let start: { x: number; y: number } | null = null;
    const drop = (): void => {
      finger = null;
      start = null;
    };
    return {
      down: (id, point) => {
        const now = latest.current;
        if (finger !== null || !now.live || point.y < pullZoneTop(now.height)) return;
        finger = id;
        start = point;
      },
      move: (id, point) => {
        if (id !== finger || start === null) return;
        const now = latest.current;
        if (!now.live) return drop();
        now.submit({ type: "aim", ...pixelsToPull(now.fit, start, point) });
      },
      up: (id) => {
        if (id !== finger) return;
        const now = latest.current;
        drop();
        if (now.live) now.submit({ type: "release" });
      },
      cancel: (id) => {
        if (id !== finger) return;
        const now = latest.current;
        drop();
        if (now.live) now.submit({ type: "cancel" });
      },
    };
  }, [isBot]);
}
