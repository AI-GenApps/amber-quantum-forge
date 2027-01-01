import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  pressedLast: "{name} estourou a última",
  youPressedLast: "Você estourou a última",
  win: "{name}!",
  left: "Restam {count}",
  press: "Estourar fileira {row}, bolha {bubble}",
  sheet: "Folha do Nim de Bolhas",
} satisfies Translation<typeof text>;
