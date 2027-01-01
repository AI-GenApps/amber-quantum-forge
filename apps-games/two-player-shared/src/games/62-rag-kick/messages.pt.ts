import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  noGoal: "Sem gol: rodada empatada",
  youGoal: "Gol seu",
  goal: "Gol de {name}",
  botHops: "O bot pula aqui",
  pitch: "Campo do Chute de Pano visto por {name}",
  arrow: "Seta",
  forward: "Pular para a frente",
  back: "Pular para trás",
} satisfies Translation<typeof text>;
