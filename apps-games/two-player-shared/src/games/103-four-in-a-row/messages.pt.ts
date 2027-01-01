import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  full: "Tabuleiro cheio",
  four: "Quatro em linha!",
  slide: "Deslize e solte",
  drop: "Soltar na coluna {column}",
  board: "Tabuleiro de Quatro em Linha",
} satisfies Translation<typeof text>;
