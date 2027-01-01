import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botPlays: "Aquí juega el bot",
  getReady: "Prepárate",
  yourServe: "Tu saque",
  youServe: "Sacas tú",
  serves: "Saca {name}",
  tapJump: "Toca para saltar",
  court: "Cancha vista por {name}: {own} puntos a {rival}, a {target}",
} satisfies Translation<typeof text>;
