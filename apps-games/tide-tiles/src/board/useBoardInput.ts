import type { Move } from "@web-games/tide-tiles-core";
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { createSwipeTracker, keyCommand } from "./input";

export interface BoardInputHandlers {
  onMove(move: Move): void;
  onUndo(): void;
  onMenu(): void;
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName));

/**
 * Swipes on the board element (pointer events: touch, pen and mouse) and the keyboard on the
 * window. While `enabled` is false (a sheet is open, the run is over) nothing is reported.
 */
export function useBoardInput(
  board: RefObject<HTMLElement | null>,
  handlers: BoardInputHandlers,
  enabled: boolean,
): void {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const element = board.current;
    if (!enabled || element === null) return undefined;
    const tracker = createSwipeTracker();
    const report = (move: Move | null): void => {
      if (move !== null) latest.current.onMove(move);
    };
    const down = (event: PointerEvent): void => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      tracker.down(event.pointerId, event.clientX, event.clientY, element.clientWidth);
      element.setPointerCapture?.(event.pointerId);
    };
    const move = (event: PointerEvent): void =>
      report(tracker.move(event.pointerId, event.clientX, event.clientY));
    const up = (event: PointerEvent): void =>
      report(tracker.up(event.pointerId, event.clientX, event.clientY));
    const key = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || isTyping(event.target)) return;
      const command = keyCommand(event);
      if (command === null) return;
      if (command.kind === "move") {
        event.preventDefault();
        latest.current.onMove(command.move);
      } else if (command.kind === "undo") {
        event.preventDefault();
        latest.current.onUndo();
      } else {
        latest.current.onMenu();
      }
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", tracker.cancel);
    window.addEventListener("keydown", key);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", tracker.cancel);
      window.removeEventListener("keydown", key);
    };
  }, [board, enabled]);
}
