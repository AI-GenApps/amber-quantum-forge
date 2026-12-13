import { useEffect, useState } from "preact/hooks";
import type { Signal } from "./signal";

/** Re-renders when the signal changes. */
export const useSignalValue = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState<T>(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};
