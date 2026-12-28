import { useEffect, useRef } from "preact/hooks";

/**
 * One finger per seat: a press that starts while another finger of this seat is still down is
 * ignored. Returns a guard to call on each pointer down; true means this press counts.
 */
export const useSinglePointer = (): ((event: PointerEvent) => boolean) => {
  const down = useRef<number | null>(null);
  useEffect(() => {
    const release = (event: PointerEvent): void => {
      if (down.current === event.pointerId) down.current = null;
    };
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    return () => {
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
    };
  }, []);
  return (event) => {
    if (down.current !== null && down.current !== event.pointerId) return false;
    down.current = event.pointerId;
    return true;
  };
};
