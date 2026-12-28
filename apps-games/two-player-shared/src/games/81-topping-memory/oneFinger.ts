import { useRef } from "preact/hooks";

/**
 * One finger per seat: a tap that comes from a second, non-primary pointer is dropped. Put
 * `onPointerDown` on the seat's root and ask `ignore()` first in every tap handler.
 */
export function useOneFinger() {
  const extra = useRef(false);
  return {
    onPointerDown(event: PointerEvent): void {
      extra.current = !event.isPrimary;
    },
    /** True when the tap being handled came from a second finger; reading it clears it. */
    ignore(): boolean {
      const was = extra.current;
      extra.current = false;
      return was;
    },
  };
}
