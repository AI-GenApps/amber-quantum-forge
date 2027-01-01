import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  sowing: "Semeando",
  pit: "Cova {pit}, {stones}",
  stones: { one: "{count} pedra", other: "{count} pedras" },
  trayYou: "Tabuleiro de mancala do seu lado",
  tray: "Tabuleiro de mancala, lado de {name}",
} satisfies Translation<typeof text>;
