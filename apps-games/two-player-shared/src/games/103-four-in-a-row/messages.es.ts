import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  full: "Tablero lleno",
  four: "¡Cuatro en línea!",
  slide: "Desliza y suelta para soltar",
  drop: "Soltar en la columna {column}",
  board: "Tablero de Cuatro en línea",
} satisfies Translation<typeof text>;
