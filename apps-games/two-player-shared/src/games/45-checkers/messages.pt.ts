import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepare-se",
  draw: "Empate",
  thinking: "Pensando...",
  waiting: "Aguardando",
  keepJumping: "Continue capturando",
  mustCapture: "A captura é obrigatória",
  count: "Peças {own} x {rival}",
  moveTo: "Mover para linha {row}, coluna {column}",
  pick: "Escolher linha {row}, coluna {column}",
  board: "Tabuleiro de damas",
} satisfies Translation<typeof text>;
