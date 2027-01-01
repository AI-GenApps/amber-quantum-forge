import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youReached: "Você chegou à meta",
  reached: "{name} chegou à meta",
  gotFirst: "{name} chegou antes",
  getReady: "Prepare-se",
  botShoots: "O bot atira aqui",
  tooQuick: "Rápido demais: segure mais um pouco",
  loaded: "Arco pronto: solte",
  holding: "Continue segurando",
  away: "Lá vai!",
  slide: "Deslize, segure, solte",
  lane: "Raia: {hit} de {total} alvos",
  targets: "Alvos",
} satisfies Translation<typeof text>;
