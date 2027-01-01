import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  fullTummy: "Barriga cheia!",
  isFull: "{name} está de barriga cheia",
  botGobbles: "O bot come aqui",
  tapColour: "Toque na sua cor",
  pool: "Uma piscina de bolas coloridas com seu jacaré embaixo",
} satisfies Translation<typeof text>;
