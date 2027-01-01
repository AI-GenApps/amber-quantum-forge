import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  threeRow: "¡Tres tableros en raya!",
  getReady: "Prepárate",
  botThinking: "El bot piensa",
  anyBoard: "Tu turno, cualquier tablero",
  forced: "Tu turno, tablero: {board}",
  placeIn: "Marcar en: {cell}",
  cell: "Tablero {board}, {cell}",
  notHere: "Aquí no",
  gridRed: "Súper tres en raya, lado de Rojo",
  gridBlue: "Súper tres en raya, lado de Azul",
  positions: [
    "arriba izquierda",
    "arriba",
    "arriba derecha",
    "izquierda",
    "centro",
    "derecha",
    "abajo izquierda",
    "abajo",
    "abajo derecha",
  ],
} satisfies Translation<typeof text>;
