import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  level: "Iguales en fichas",
  moreYou: "Más fichas: ganas",
  more: "Más fichas: gana {name}",
  passing: "Sin jugada, pasas",
  theyPass: "{name} pasa, juega otra vez",
  discs: "Fichas",
  board: "Tablero de reversi, lado de {name}",
  square: "Fila {row}, columna {column}, {what}",
  playable: "disponible",
  empty: "vacía",
  redDisc: "ficha roja",
  blueDisc: "ficha azul",
} satisfies Translation<typeof text>;
