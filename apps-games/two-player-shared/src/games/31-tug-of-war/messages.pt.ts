import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepare-se",
  pulled: "Puxou!",
  botTaps: "O bot toca aqui",
  tapAnywhere: "Toque sem parar!",
  flag: {
    one: "A bandeira está {count} marca para o lado de {name}",
    other: "A bandeira está {count} marcas para o lado de {name}",
  },
  taps: "Toques",
} satisfies Translation<typeof text>;
