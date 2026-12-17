import { useCallback, useEffect, useRef } from "preact/hooks";

/** A press that was never released is forgotten after this long. */
const STALE_MS = 1500;

export interface PressHandlers {
  onPointerDown(event: PointerEvent): void;
  onClick(event: MouseEvent): void;
}

/**
 * One finger per seat. `press(act)` returns the handlers for a control: a touch acts on press,
 * a second finger that lands while the first is still down is ignored, and the seat can tap again
 * only after the finger lifted. A keyboard "click" (which has no press before it) acts too.
 */
export function useFinger(): (act: () => void) => PressHandlers {
  const fingers = useRef(new Map<number, number>());
  useEffect(() => {
    const lift = (event: PointerEvent): void => void fingers.current.delete(event.pointerId);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    return () => {
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
    };
  }, []);
  return useCallback(
    (act) => ({
      onPointerDown: (event) => {
        const now = event.timeStamp;
        for (const [id, at] of fingers.current) {
          if (now - at > STALE_MS) fingers.current.delete(id);
        }
        if (fingers.current.size > 0) return;
        fingers.current.set(event.pointerId, now);
        act();
      },
      onClick: (event) => {
        if (event.detail === 0) act();
      },
    }),
    [],
  );
}
