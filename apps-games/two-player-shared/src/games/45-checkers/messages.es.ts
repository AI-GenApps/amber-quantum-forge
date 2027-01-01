import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepárate",
  draw: "Tablas",
  thinking: "Pensando...",
  waiting: "Espera",
  keepJumping: "Sigue saltando",
  mustCapture: "Debes capturar",
  count: "Fichas {own} a {rival}",
  moveTo: "Mover a fila {row}, columna {column}",
  pick: "Elegir fila {row}, columna {column}",
  board: "Tablero de damas",
} satisfies Translation<typeof text>;
