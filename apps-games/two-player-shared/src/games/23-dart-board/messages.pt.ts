import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  bull: "Mosca",
  miss: "Fora",
  bust: "Estourou",
  finish: "Fechou!",
  closest: "Mais perto?",
  getReady: "Prepare-se",
  bustLost: "Estourou: perdeu a vez",
  busts: "{name} estourou",
  youFinish: "Você fechou!",
  nameFinish: "{name} fechou!",
  finishes: "{name} fechou",
  missedBoard: "Fora do alvo",
  missed: "{name} errou",
  scored: "{name} fez {points}",
  botAiming: "O bot está mirando",
  liftToThrow: "Solte para lançar",
  pressToAim: "Arraste para mirar",
  waitPlayer: "Aguarde sua vez",
  board: "Alvo de dardos: faltam {points}",
  sudden: "Morte súbita",
  round: "R {n}/{total}",
  turnLost: "Vez perdida",
  turn: "Vez: {points}",
} satisfies Translation<typeof text>;
