import type { Move } from "@web-games/merge-trails-core";
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { keyCommand, keyDirection, swipeDirection, swipeThreshold } from "./input";

export interface BoardInputHandlers {
  readonly onMove: (move: Move) => void;
  readonly onUndo?: () => void;
  readonly onRestart?: () => void;
  /** False while a sheet is open or the game is over. */
  readonly enabled: boolean;
}

const isTyping = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null;
  const tag = element?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || element?.isContentEditable === true;
};

/**
 * Swipe on the board (pointer events, fires as soon as the drag passes the threshold) and
 * arrows, WASD, Z and R on the keyboard. Handlers are read through a ref so the listeners stay put.
 */
export function useBoardInput(
  ref: RefObject<HTMLElement | null>,
  handlers: BoardInputHandlers,
): void {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    let start: { id: number; x: number; y: number; fired: boolean } | null = null;
    const down = (event: PointerEvent): void => {
      if (start || event.button > 0) return;
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, fired: false };
      element.setPointerCapture?.(event.pointerId);
    };
    const move = (event: PointerEvent): void => {
      if (!start || start.id !== event.pointerId || start.fired) return;
      const box = element.getBoundingClientRect();
      const direction = swipeDirection(
        event.clientX - start.x,
        event.clientY - start.y,
        swipeThreshold(box.width),
      );
      if (direction === null) return;
      start.fired = true;
      if (latest.current.enabled) latest.current.onMove(direction);
    };
    const end = (event: PointerEvent): void => {
      if (start?.id === event.pointerId) start = null;
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
    };
  }, [ref]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey || event.metaKey || isTyping(event.target)) return;
      const current = latest.current;
      const command = keyCommand(event.key, event.ctrlKey);
      if (command === "undo") {
        event.preventDefault();
        current.onUndo?.();
        return;
      }
      if (command === "restart") {
        current.onRestart?.();
        return;
      }
      const direction = event.ctrlKey ? null : keyDirection(event.key);
      if (direction === null || !current.enabled) return;
      event.preventDefault();
      current.onMove(direction);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
