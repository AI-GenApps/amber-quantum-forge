import { messages } from "../i18n";

/** The dialog that offers a reload when a screen cannot load. */
export const recoverText = messages("messages/recover", {
  failed: "Couldn’t load this screen. Try again to reload.",
  offline: "You’re offline. Reconnect and try again.",
  interrupts: "Reloading may interrupt this match.",
  retry: "Try again",
  keep: "Keep playing",
});
