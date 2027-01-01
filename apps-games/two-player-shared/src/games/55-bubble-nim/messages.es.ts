import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  pressedLast: "{name} apretó la última",
  youPressedLast: "Apretaste la última",
  win: "¡{name}!",
  left: "Quedan {count}",
  press: "Apretar fila {row}, burbuja {bubble}",
  sheet: "Plancha de Nim de burbujas",
} satisfies Translation<typeof text>;
