import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botDodges: "Aquí esquiva el bot",
  ouch: "¡Ay!",
  swipe: "Desliza para saltar",
  floor: "Suelo de púas visto por {viewer}, {waves} oleadas superadas",
  waves: "Oleadas",
} satisfies Translation<typeof text>;
