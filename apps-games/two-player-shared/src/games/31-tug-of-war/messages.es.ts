import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepárate",
  pulled: "¡Tirón ganado!",
  botTaps: "Aquí toca el bot",
  tapAnywhere: "¡Toca donde sea!",
  flag: {
    one: "La bandera está {count} marca hacia {name}",
    other: "La bandera está {count} marcas hacia {name}",
  },
  taps: "Toques",
} satisfies Translation<typeof text>;
