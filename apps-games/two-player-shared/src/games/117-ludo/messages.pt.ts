import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  board: "Tabuleiro de ludo. As estrelas são casas seguras. {pieces}",
  pieces: "Peões {mark}: {list}",
  yard: "base",
  home: "chegada",
  step: "casa {n}",
  start: "saída",
  move: "Mover {piece}",
  moveFromTo: "Mover {piece} de {from} para {to}",
  rollDice: "Jogar dado",
  startLabel: "Saída",
  moving: "Movendo…",
  passing: "Passando…",
} satisfies Translation<typeof text>;
