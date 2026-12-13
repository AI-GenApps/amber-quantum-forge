import { createSignal, type Signal } from "../state/signal";

export interface Announcer {
  readonly message: Signal<string>;
  say(text: string): void;
  clear(): void;
}

/** A trailing zero-width mark makes a repeated sentence a new text, so it is read again. */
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
