import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  allSquare: "Tudo igual",
  boardMaster: "Fera da prancha!",
  outTossed: "Arremessos superados",
  roundDone: "Rodada {n} encerrada",
  botThrowing: "O bot está jogando",
  botWaits: "O bot espera",
  moving: "Saco em movimento",
  swipeLonger: "Deslize mais longo e rápido",
  swipe: "Sua vez: deslize",
  toYou: "+{points} para você",
  to: "+{points} para {name}",
  noScore: "sem pontos",
  tally: "Rodada {n}: {me} {mine}, {them} {theirs}, {verdict}",
  board: "Rodada {n}: {mine} pontos aqui, {theirs} de {name}, ganha quem chegar a {goal}",
  round: "Rodada {n}",
  toss: "{name}: {result}",
  results: {
    board: "Na prancha",
    hole: "No buraco!",
    short: "Ficou curto",
    long: "Passou direto",
    side: "Saiu pelo lado",
    lost: "Tempo esgotado",
    off: "Escorregou para fora",
  },
} satisfies Translation<typeof text>;
