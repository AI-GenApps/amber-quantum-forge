import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  jumped: "{name} queimou a largada!",
  got: "Peguei!",
  tooEarly: "Cedo demais!",
  tooSlow: "Tarde demais",
  getReady: "Prepare-se",
  botGrabs: "O bot pega",
  grab: "Pegue!",
  again: "De novo: espere a tampa",
  botWatching: "O bot está de olho",
  wait: "Espere a tampa",
  vault: "Um cofre com uma joia sob a tampa",
  tapGrab: "Toque para pegar",
} satisfies Translation<typeof text>;
