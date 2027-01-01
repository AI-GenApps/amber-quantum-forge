import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  shoved: "Empurrão para fora!",
  pushed: "Fora do ringue",
  botTaps: "O bot toca aqui",
  tapAnywhere: "Toque sem parar!",
  ring: "O ringue está {units} quartos de unidade para o lado de {name}",
  tap: "TOQUE",
  taps: "Toques",
  theirTaps: "Toques de {name}",
} satisfies Translation<typeof text>;
