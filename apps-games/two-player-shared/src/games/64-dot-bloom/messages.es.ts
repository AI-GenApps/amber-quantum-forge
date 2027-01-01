import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  blooming: "Floreciendo...",
  win: "¡{name}!",
  tapCell: "Toca una celda tuya",
  cells: "Celdas {own} a {other}",
  addPetal: "Añadir pétalo, fila {row}, columna {column}",
  board: "Tablero de Puntos en flor",
} satisfies Translation<typeof text>;
