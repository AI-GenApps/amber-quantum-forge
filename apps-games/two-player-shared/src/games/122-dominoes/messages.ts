import { messages } from "../../i18n";

export const text = messages("games/122-dominoes/messages", {
  play: "Play",
  left: "Left · {n}",
  right: "Right · {n}",
  draw: "Draw ({n})",
  pass: "Pass",
  mustDraw: "Nothing fits. Draw a tile.",
  mustPass: "Nothing fits. Pass.",
  drew: "{name} drew a tile.",
  passed: "{name} passed.",
  blocked: "Blocked",
  hand: "Your tiles",
  tile: "{a} and {b}",
  rival: "Tiles held by {name}: {n}.",
  chain: "Tiles in the chain: {n}. Left end {a}, right end {b}.",
  empty: "No tiles on the table yet.",
});
