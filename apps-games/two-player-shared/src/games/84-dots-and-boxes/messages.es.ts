import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  mostYou: "Más cajas: ganas",
  most: "Más cajas: {winner}",
  boxes: "Cajas",
  drawLine: "Trazar línea {line} de {total}",
  grid: "Cuadrícula de Puntos y cajas, {red} cajas de Rojo, {blue} de Azul",
} satisfies Translation<typeof text>;
