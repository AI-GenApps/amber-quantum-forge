import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  allSquare: "Empate",
  master: "¡Lluvia perfecta!",
  outFired: "Te superaron",
  getReady: "Prepárate",
  botFires: "Aquí dispara el bot",
  reloading: "Recargando",
  fire: "Toca para disparar",
  sky: "{own} aciertos, {name} {rival}, a {target}",
  firstTo: "A {target}",
  hits: "Aciertos",
} satisfies Translation<typeof text>;
