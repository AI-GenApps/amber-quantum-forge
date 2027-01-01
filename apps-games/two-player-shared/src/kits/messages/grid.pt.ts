import type { Translation } from "../../i18n";
import type { gridText } from "./grid";

export default {
  board: "Tabuleiro",
  cell: "Linha {row}, coluna {column}",
} satisfies Translation<typeof gridText>;
