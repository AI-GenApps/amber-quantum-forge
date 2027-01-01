import { messages } from "../../i18n";

export const text = messages("games/119-crazy-eights/messages", {
  /** In the order of the suits: spades, hearts, diamonds, clubs. */
  suits: ["Spades", "Hearts", "Diamonds", "Clubs"],
  /** Jack, Queen, King and Ace. */
  faces: ["Jack", "Queen", "King", "Ace"],
  card: "{rank} of {suit}",
  hint: "Match suit or rank · Eights are wild",
  played: "{name} played {card}",
  drewCard: "{name} drew a card",
  passed: "{name} passed",
  notSent: "Move not sent. Try again",
  chooseSuit: "Choose a suit",
  drew: "Drew {card}",
  points: { one: "{count} pt", other: "{count} pts" },
  last: "Last!",
  back: "Back to hand",
  draw: "Draw",
  pass: "Pass",
  topCard: "Top card",
  stock: "Draw · {count}",
});
