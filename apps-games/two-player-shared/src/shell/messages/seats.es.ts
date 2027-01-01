import type { Translation } from "../../i18n";
import type { seatText } from "./seats";

export default {
  red: "Rojo",
  blue: "Azul",
  you: "Tú",
  bot: "Bot",
  youInside: "tú",
  youSubject: "Jugador",
  yourTurn: "Tu turno",
  yourMove: "Te toca",
  yourShot: "Tu tiro",
  turnOf: "Turno de {name}",
  shotOf: "Tiro de {name}",
  throwing: "{name} lanza",
  aiming: "{name} apunta",
  rolling: "{name} tira los dados",
  bowling: "{name} lanza la bola",
  youWin: "Ganas",
  wins: "Gana {name}",
  draw: "Empate",
  aDraw: "Empate",
} satisfies Translation<typeof seatText>;
