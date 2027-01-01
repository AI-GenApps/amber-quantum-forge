import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youReached: "¡Llegaste a 100!",
  reached: "{name} llegó a 100",
  youRolled: "Sacaste {roll}",
  rolled: "{name} sacó {roll}",
  youLadder: "{roll} · escalera {to}",
  ladder: "{name}: {roll} · escalera {to}",
  youSnake: "{roll} · serpiente {to}",
  snake: "{name}: {roll} · serpiente {to}",
  yourRoll: "Tu tirada",
  rollOf: "Tirada de {name}",
  botRolls: "Tira el bot",
  roll: "Tirar",
  done: "Fin",
  wait: "Espera",
  board: "Tablero de serpientes y escaleras",
  start: "Salida",
  atStart: "salida",
} satisfies Translation<typeof text>;
