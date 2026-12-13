import { createSignal, type Signal } from "../state/signal";

export interface Announcer {
  readonly message: Signal<string>;
  say(text: string): void;
  clear(): void;
}

/** A zero-width mark makes two equal messages in a row still count as a change for screen readers. */
const MARK = "​";

export const createAnnouncer = (): Announcer => {
  const message = createSignal("");
  let toggle = false;
  return {
    message,
    say(text) {
      toggle = !toggle;
      message.set(toggle ? text : `${text}${MARK}`);
    },
    clear() {
      message.set("");
    },
  };
};
