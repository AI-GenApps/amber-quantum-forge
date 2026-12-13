/** Polite live-region announcements for every move (screen readers). */
export interface Announcer {
  say(message: string): void;
  readonly last: string;
  subscribe(listener: (message: string) => void): () => void;
}

export const createAnnouncer = (): Announcer => {
  const listeners = new Set<(message: string) => void>();
  let last = "";
  let flip = false;
  return {
    get last() {
      return last;
    },
    say(message) {
      // Alternate a trailing space so identical messages are announced again.
      flip = !flip;
      last = flip ? message : `${message} `;
      for (const listener of [...listeners]) listener(last);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
