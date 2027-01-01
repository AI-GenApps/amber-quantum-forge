import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  jumped: "¡{name} se adelantó!",
  got: "¡La tienes!",
  tooEarly: "¡Muy pronto!",
  tooSlow: "Muy lento",
  getReady: "Prepárate",
  botGrabs: "El bot agarra",
  grab: "¡Agarra!",
  again: "Otra vez: espera la tapa",
  botWatching: "El bot vigila",
  wait: "Espera la tapa",
  vault: "Una bóveda con una gema bajo una tapa",
  tapGrab: "Toca donde sea para agarrar",
} satisfies Translation<typeof text>;
