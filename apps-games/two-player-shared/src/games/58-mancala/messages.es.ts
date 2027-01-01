import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  sowing: "Sembrando",
  pit: "Hoyo {pit}, {stones}",
  stones: { one: "{count} piedra", other: "{count} piedras" },
  trayYou: "Tablero de mancala visto por ti",
  tray: "Tablero de mancala, lado de {name}",
} satisfies Translation<typeof text>;
