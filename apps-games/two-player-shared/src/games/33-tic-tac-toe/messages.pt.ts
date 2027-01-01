import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  drawRound: "Deu velha",
  youWinRound: "Você venceu a rodada",
  winsRound: "{name} venceu a rodada",
  getReady: "Prepare-se",
  botThinking: "Bot pensando",
  botWaits: "O bot espera",
  board: "Tabuleiro de Jogo da Velha, lado de {name}",
  empty: "Linha {row}, coluna {column}, vazia",
  cross: "Linha {row}, coluna {column}, xis",
  ring: "Linha {row}, coluna {column}, bola",
} satisfies Translation<typeof text>;
