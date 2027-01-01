import type { Translation } from "../../i18n";
import type { playText } from "./play";

export default {
  getReady: "Prepare-se",
  thinking: "Pensando...",
  waiting: "Aguardando",
  goAgain: "Jogue de novo",
  suddenDeath: "Morte súbita",
  deadHeat: "Empate",
  gotThereFirst: "{name} chegou antes",
  levelBell: "Empate no fim do tempo",
  waitForPlayer: "Aguarde sua vez",
  botAiming: "O bot está mirando",
  botThinking: "Bot pensando",
  points: "Pontos",
  player: "Jogador",
  time: "Tempo",
  yourPoints: "Seus pontos",
  theirPoints: "Pontos de {name}",
  botPlays: "O bot joga aqui",
} satisfies Translation<typeof playText>;
