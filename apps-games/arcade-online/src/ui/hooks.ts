import { useEffect, useState } from "preact/hooks";
import type { Signal } from "../signal";

/** The current value of a signal; the component renders again when it changes. */
export const useSignalValue = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};
