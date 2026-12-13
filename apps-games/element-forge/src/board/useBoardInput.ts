import type { PointerEventHandler } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { isUndoKey, keyDirection, SWIPE_THRESHOLD, swipeDirection } from "./input";

type PointerHandler = PointerEventHandler<HTMLElement>;

export interface SwipeHandlers {
  onPointerDown: PointerHandler;
  onPointerMove: PointerHandler;
  onPointerUp: PointerHandler;
  onPointerCancel: PointerHandler;
}

interface Gesture {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  fired: boolean;
}

/** Pointer handlers that turn a drag on the board into one move as soon as it passes the threshold. */
export const useSwipe = (
  onMove: (direction: number) => void,
  enabled: boolean,
  threshold: number = SWIPE_THRESHOLD,
): SwipeHandlers => {
  const gesture = useRef<Gesture | null>(null);

  const check = (event: PointerEvent): void => {
    const current = gesture.current;
    if (!current || current.fired || event.pointerId !== current.id) return;
    const direction = swipeDirection(
      event.clientX - current.x,
      event.clientY - current.y,
      threshold,
    );
    if (direction === null) return;
    current.fired = true;
    onMove(direction);
  };

  return {
    onPointerDown: (event) => {
      if (!enabled || (event.pointerType === "mouse" && event.button !== 0)) return;
      gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, fired: false };
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Capture is a nicety; the gesture still works without it.
      }
    },
    onPointerMove: (event) => check(event),
    onPointerUp: (event) => {
      check(event);
      gesture.current = null;
    },
    onPointerCancel: () => {
      gesture.current = null;
    },
  };
};

/** True while a dialog (sheet or modal) is open: the board must not react to keys then. */
const dialogOpen = (): boolean => document.querySelector('[role="dialog"]') !== null;

/** Arrow keys and W A S D move, Z or U undoes. Ignored while typing or while a dialog is open. */
export const useBoardKeys = (
  onMove: (direction: number) => void,
  onUndo: () => void,
  enabled: boolean,
): void => {
  const latest = useRef({ onMove, onUndo });
  latest.current = { onMove, onUndo };
  useEffect(() => {
    if (!enabled) return undefined;
    const handle = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey || dialogOpen()) return;
      const target = event.target;
      if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      const direction = keyDirection(event.key);
      if (direction !== null) {
        event.preventDefault();
        latest.current.onMove(direction);
      } else if (isUndoKey(event.key)) {
        event.preventDefault();
        latest.current.onUndo();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [enabled]);
};
