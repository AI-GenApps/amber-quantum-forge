import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";

/** Milliseconds left of `totalMs`, counted from the moment `running` turns on. */
export const useCountdown = (totalMs: number, running: boolean, onDone: () => void): number => {
  const { timing } = useApp();
  const [left, setLeft] = useState(totalMs);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!running) return undefined;
    const started = timing.nowMs();
    let finished = false;
    const tick = (): void => {
      const rest = Math.max(0, totalMs - (timing.nowMs() - started));
      setLeft(rest);
      if (rest > 0 || finished) return;
      finished = true;
      cancel();
      done.current();
    };
    const cancel = timing.every(tick, 200);
    return cancel;
  }, [timing, totalMs, running]);
  return left;
};
