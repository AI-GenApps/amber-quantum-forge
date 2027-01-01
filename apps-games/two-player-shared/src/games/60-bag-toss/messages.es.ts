import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  allSquare: "Empate",
  boardMaster: "¡Puntería total!",
  outTossed: "Te superaron",
  roundDone: "Fin de la ronda {n}",
  botThrowing: "Lanza el bot",
  botWaits: "El bot espera",
  moving: "La bolsa se mueve",
  swipeLonger: "Desliza arriba, más largo y rápido",
  swipe: "Tu tiro: desliza arriba",
  toYou: "+{points} para ti",
  to: "+{points} para {name}",
  noScore: "sin puntos",
  tally: "Ronda {n}: {me} {mine}, {them} {theirs}, {verdict}",
  board: "Ronda {n}: {mine} puntos aquí, {theirs} para {name}, a {goal}",
  round: "Ronda {n}",
  toss: "{name}: {result}",
  results: {
    board: "En la tabla",
    hole: "¡Al hoyo!",
    short: "Quedó corta",
    long: "Se pasó",
    side: "Fuera por el lado",
    lost: "Se acabó el tiempo",
    off: "Se resbaló",
  },
} satisfies Translation<typeof text>;
