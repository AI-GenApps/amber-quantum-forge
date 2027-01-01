import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  board: "Tablero de ludo. Las estrellas son seguras. {pieces}",
  pieces: "Fichas {mark}: {list}",
  yard: "casa",
  home: "meta",
  step: "casilla {n}",
  start: "salida",
  move: "Mover {piece}",
  moveFromTo: "Mover {piece} de {from} a {to}",
  rollDice: "Tirar el dado",
  startLabel: "Salida",
  moving: "Moviendo…",
  passing: "Pasando…",
} satisfies Translation<typeof text>;
