import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yours: "Tu piedra",
  place: "Colocar",
  pick: "Toca un punto",
  taken: "Ese punto está ocupado.",
  left: "Mover a la izquierda",
  right: "Mover a la derecha",
  up: "Mover arriba",
  down: "Mover abajo",
  board: "Tablero de 15 por 15",
  empty: "Fila {row}, columna {column}, vacío",
  stone: "Fila {row}, columna {column}, {name}",
  last: "{name}: fila {row}, columna {column}",
} satisfies Translation<typeof text>;
