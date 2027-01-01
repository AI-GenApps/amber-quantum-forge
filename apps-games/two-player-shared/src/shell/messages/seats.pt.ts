import type { Translation } from "../../i18n";
import type { seatText } from "./seats";

export default {
  red: "Vermelho",
  blue: "Azul",
  you: "Você",
  bot: "Bot",
  youInside: "você",
  youSubject: "Você",
  yourTurn: "Sua vez",
  yourMove: "Sua jogada",
  yourShot: "Seu lance",
  turnOf: "Vez de {name}",
  shotOf: "Lance de {name}",
  throwing: "{name} arremessa",
  aiming: "{name} está mirando",
  rolling: "{name} joga os dados",
  bowling: "{name} joga a bola",
  youWin: "Você venceu",
  wins: "{name} venceu",
  draw: "Empate",
  aDraw: "Empate",
} satisfies Translation<typeof seatText>;
