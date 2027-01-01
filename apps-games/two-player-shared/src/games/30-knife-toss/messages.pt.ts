import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  master: "Fera do tronco!",
  outChopped: "Lâminas superadas",
  getReady: "Prepare-se",
  nextBlade: "Próxima faca vence",
  nextLog: "Já vem outro tronco",
  botThrows: "O bot atira aqui",
  tapThrow: "Toque para atirar",
  log: "Tronco {n}: você tem {points} de {total} pontos",
  points: "Pontos",
  spacing: "Cada faca precisa de {degrees} graus de madeira livre.",
} satisfies Translation<typeof text>;
