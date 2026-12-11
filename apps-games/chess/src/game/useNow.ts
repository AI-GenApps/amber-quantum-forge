import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";

export const CLOCK_REFRESH_MS = 100;

export const useNow = (enabled: boolean): number => {
  const { timing } = useApp();
  const [now, setNow] = useState(() => timing.nowMs());
  useEffect(() => {
    setNow(timing.nowMs());
    if (!enabled) return undefined;
    return timing.every(() => setNow(timing.nowMs()), CLOCK_REFRESH_MS);
  }, [enabled, timing]);
  return now;
};
