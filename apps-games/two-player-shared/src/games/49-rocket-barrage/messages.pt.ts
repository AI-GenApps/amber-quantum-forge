import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  allSquare: "Tudo igual",
  master: "Chuva certeira!",
  outFired: "Foguetes superados",
  getReady: "Prepare-se",
  botFires: "O bot atira aqui",
  reloading: "Recarregando",
  fire: "Toque para atirar",
  sky: "{own} acertos, {name} {rival}, ganha quem chegar a {target}",
  firstTo: "Meta: {target}",
  hits: "Acertos",
} satisfies Translation<typeof text>;
