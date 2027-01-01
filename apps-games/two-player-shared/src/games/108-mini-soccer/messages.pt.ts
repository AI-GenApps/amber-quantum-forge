import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  levelWhistle: "Empate no apito final",
  fullTime: "Fim de jogo: {winner}",
  kickOff: "Gol! Vem a saída de bola",
  botRuns: "O bot corre aqui",
  golden: "Gol de ouro: quem marcar vence",
  drag: "Arraste para correr, esbarre na bola",
  pitch: "Campo visto por {viewer}: {me} {mine} gols, {them} {theirs}, faltam {time}",
  goldenGoal: "Gol de ouro",
  goals: "Gols",
} satisfies Translation<typeof text>;
