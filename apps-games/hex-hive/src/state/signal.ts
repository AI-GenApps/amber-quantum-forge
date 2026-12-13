import { useEffect, useState } from "preact/hooks";

type SignalListener<T> = (value: T) => void;

/** A tiny observable value; screens subscribe through {@link useSignal}. */
export interface Signal<T> {
  get(): T;
  set(next: T): void;
  subscribe(listener: SignalListener<T>): () => void;
}

export const createSignal = <T>(initial: T): Signal<T> => {
  let value = initial;
  const listeners = new Set<SignalListener<T>>();
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const listener of [...listeners]) listener(next);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};

export const useSignal = <T>(signal: Signal<T>): T => {
  const [value, setValue] = useState<T>(signal.get());
  useEffect(() => {
    setValue(signal.get());
    return signal.subscribe(setValue);
  }, [signal]);
  return value;
};
