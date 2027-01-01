import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  threeRow: "Três tabuleiros em linha!",
  getReady: "Prepare-se",
  botThinking: "Bot pensando",
  anyBoard: "Qualquer tabuleiro",
  forced: "Jogue: {board}",
  placeIn: "Marcar em: {cell}",
  cell: "Tabuleiro {board}, casa {cell}",
  notHere: "Aqui não",
  gridRed: "Grade do Super Jogo da Velha, lado Vermelho",
  gridBlue: "Grade do Super Jogo da Velha, lado Azul",
  positions: [
    "superior esquerdo",
    "superior",
    "superior direito",
    "esquerdo",
    "central",
    "direito",
    "inferior esquerdo",
    "inferior",
    "inferior direito",
  ],
} satisfies Translation<typeof text>;
