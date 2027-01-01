import { useEffect, useMemo, useState } from "preact/hooks";
import type { ImpostorView } from "./Phone";

/** Seconds left, counted on this device from the moment the view arrived. */
export function useLeft(v: ImpostorView) {
  const until = useMemo(() => performance.now() + v.remaining, [v]);
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!v.remaining) return;
    const timer = setInterval(() => {
      refresh((n) => n + 1);
      if (performance.now() >= until) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [until, v.remaining]);
  return Math.ceil(Math.max(0, until - performance.now()) / 1000);
}
