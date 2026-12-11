import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { celebrate, flourish } from "./presets";
import { COUNT_STEP_MS } from "./timings";

export const useFlourish = <T extends HTMLElement>(active: boolean) => {
  const { motion } = useApp();
  const ref = useRef<T>(null);
  useEffect(() => {
    if (active && ref.current) void flourish(motion, ref.current);
  }, [active, motion]);
  return ref;
};

export const useCelebrate = <T extends HTMLElement>(open: boolean) => {
  const { motion } = useApp();
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>("[data-celebrate]"));
    void celebrate(motion, items);
  }, [open, motion]);
  return ref;
};

export const useCountUp = (target: number): number => {
  const { motion, timing } = useApp();
  const reduced = motion.reduced;
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (reduced) {
      setValue(target);
      return;
    }
    let cancelled = false;
    const run = async (): Promise<void> => {
      for (let step = 1; step <= target; step += 1) {
        await timing.wait(COUNT_STEP_MS);
        if (cancelled) return;
        setValue(step);
      }
    };
    setValue(0);
    void run();
    return () => {
      cancelled = true;
    };
  }, [target, reduced, timing]);
  return value;
};
