import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  drawRound: "Ronda empatada",
  youWinRound: "Ganas la ronda",
  winsRound: "{name} gana la ronda",
  getReady: "Prepárate",
  botThinking: "El bot piensa",
  botWaits: "El bot espera",
  board: "Tablero de tres en raya, lado de {name}",
  empty: "Fila {row}, columna {column}, vacía",
  cross: "Fila {row}, columna {column}, cruz",
  ring: "Fila {row}, columna {column}, círculo",
} satisfies Translation<typeof text>;
