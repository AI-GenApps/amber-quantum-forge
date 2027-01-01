import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youReached: "Llegaste a la meta",
  reached: "{name} llegó a la meta",
  gotFirst: "{name} llegó antes",
  getReady: "Prepárate",
  botShoots: "Aquí tira el bot",
  tooQuick: "Muy rápido: mantén un poco más",
  loaded: "Cargado: suelta para tirar",
  holding: "Sigue así",
  away: "¡Va!",
  slide: "Desliza, mantén, suelta",
  lane: "Carril: {hit} de {total} blancos",
  targets: "Blancos",
} satisfies Translation<typeof text>;
