import { messages } from "../../i18n";

export const text = messages("games/4-shape-snap/messages", {
  youTake: "You take the round",
  takes: "{name} takes the round",
  got: "Got it!",
  nameGot: "{name} got it",
  lockedOut: "Locked out",
  botLooking: "Bot is looking",
  match: "Match, or odd one out",
  getSet: "Get set",
  snap: "Snap!",
  cards: "Cards",
  /** A drawing read aloud, such as "coral star". */
  item: "{tint} {shape}",
  tints: { coral: "coral", blue: "blue", teal: "teal", butter: "butter", violet: "violet" },
  shapes: {
    disc: "disc",
    triangle: "triangle",
    square: "square",
    star: "star",
    drop: "drop",
    bolt: "bolt",
  },
});
