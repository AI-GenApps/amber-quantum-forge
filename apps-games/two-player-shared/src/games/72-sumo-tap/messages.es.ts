import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  shoved: "¡Fuera del ring!",
  pushed: "Te sacaron",
  botTaps: "Aquí toca el bot",
  tapAnywhere: "¡Toca donde sea!",
  ring: "El ring está {units} cuartos de unidad hacia {name}",
  tap: "TOCA",
  taps: "Toques",
  theirTaps: "Toques de {name}",
} satisfies Translation<typeof text>;
