import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botPlays: "O bot joga aqui",
  getReady: "Prepare-se",
  yourServe: "Seu saque",
  youServe: "Você saca",
  serves: "{name} saca",
  tapJump: "Toque para pular",
  court: "Quadra vista por {name}: {own} pontos a {rival}, ganha quem chegar a {target}",
} satisfies Translation<typeof text>;
