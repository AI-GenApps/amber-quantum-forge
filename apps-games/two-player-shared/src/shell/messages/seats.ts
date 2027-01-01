import { messages } from "../../i18n";

/** Names of the sides and the turn lines every game shares. `{name}` is a side or a player. */
export const seatText = messages("shell/messages/seats", {
  red: "Red",
  blue: "Blue",
  you: "You",
  bot: "Bot",
  /** In the middle of a sentence, such as a board label. */
  youInside: "you",
  /** The player as the subject of a verb about a named side: "You" itself in English. */
  youSubject: "You",
  yourTurn: "Your turn",
  yourMove: "Your move",
  yourShot: "Your shot",
  turnOf: "{name}'s turn",
  shotOf: "{name}'s shot",
  throwing: "{name} is throwing",
  aiming: "{name} is aiming",
  rolling: "{name} is rolling",
  bowling: "{name} is rolling",
  youWin: "You win",
  wins: "{name} wins",
  draw: "Draw",
  aDraw: "A draw",
});
