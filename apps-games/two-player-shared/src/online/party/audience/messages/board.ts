import { messages } from "../../../../i18n";

/** Words drawn on the board the TV and watchers see. */
export const boardText = messages("online/party/audience/messages/board", {
  held: "Held",
  deck: "Deck · {n}",
  draw: "Draw",
  played: "Played",
  goal: "Goal · {name}",
  pips: {
    one: "{name} · {count} pip · {bar} on bar",
    other: "{name} · {count} pips · {bar} on bar",
  },
  roll: "Roll",
  blocked: "Blocked",
  leftDice: "Left {dice}",
  borneOff: "Borne off",
  names: {
    "wall-dash": "wall-dash board",
    "pair-flip": "pair-flip board",
    "dot-bloom": "dot-bloom board",
    "card-chase": "card-chase board",
    "dice-sheet-2": "dice-sheet-2 board",
    "shut-the-box": "shut-the-box board",
    backgammon: "backgammon board",
  },
  red: "Red",
  blue: "Blue",
});
