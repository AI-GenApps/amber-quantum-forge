import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  mostYou: "Mais quadrados, você venceu",
  most: "Mais quadrados, {winner}",
  boxes: "Quadrados",
  drawLine: "Traçar linha {line} de {total}",
  grid: "Grade de Pontinhos, {red} quadrados do Vermelho, {blue} do Azul",
} satisfies Translation<typeof text>;
