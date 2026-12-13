import type { Direction } from "@web-games/hex-hive-core";
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { createGesture, MIN_SWIPE_PX } from "./gesture";

/** Pointer-event swipes on an element (touch, pen and mouse). The element needs `touch-action: none`. */
export const useSwipe = (
  target: RefObject<HTMLElement | null>,
  onSwipe: (direction: Direction) => void,
): void => {
  const handler = useRef(onSwipe);
  handler.current = onSwipe;
  useEffect(() => {
    const element = target.current;
    if (!element) return undefined;
    const gesture = createGesture(() =>
      Math.max(MIN_SWIPE_PX, element.getBoundingClientRect().width * 0.06),
    );
    const down = (event: PointerEvent): void => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      gesture.begin(event.pointerId, event.clientX, event.clientY);
      try {
        // Keeps the release coming to the board even when the finger ends outside it.
        element.setPointerCapture?.(event.pointerId);
      } catch {
        // A synthetic pointer has nothing to capture.
      }
    };
    const up = (event: PointerEvent): void => {
      const direction = gesture.end(event.pointerId, event.clientX, event.clientY);
      if (direction !== null) handler.current(direction);
    };
    const cancel = (): void => gesture.cancel();
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", cancel);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", cancel);
    };
  }, [target]);
};
