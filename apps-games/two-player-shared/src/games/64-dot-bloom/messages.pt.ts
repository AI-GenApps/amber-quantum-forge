import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  blooming: "Florescendo...",
  win: "{name}!",
  tapCell: "Toque numa casa sua",
  cells: "{own} x {other}",
  addPetal: "Pôr pétala, linha {row}, coluna {column}",
  board: "Tabuleiro de Pontos em Flor",
} satisfies Translation<typeof text>;
