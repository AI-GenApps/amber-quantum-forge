export type SignalListener<T> = (value: T) => void;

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

export const derive = <T, R>(source: Signal<T>, select: (value: T) => R): Signal<R> => {
  const out = createSignal(select(source.get()));
  source.subscribe((value) => out.set(select(value)));
  return out;
};
