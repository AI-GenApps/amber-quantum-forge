import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  allSquare: "Empate",
  cleared: "¡Mesa limpia!",
  outTossed: "Te superaron",
  getReady: "Prepárate",
  botThrowing: "Lanza el bot",
  botWaits: "El bot espera",
  inAir: "Bola en el aire",
  swipeMore: "Desliza arriba, más largo y rápido",
  tieBreak: "Desempate: un vaso cada uno",
  ball: "Bola {n} de {total}: desliza arriba",
  resultBy: "{name}: {result}",
  table: "Mesa: te quedan {own} vasos. {name}: {rival} vasos.",
  cups: "Vasos",
  results: {
    splash: "¡Adentro!",
    "rim-in": "¡Borde y adentro!",
    "rim-out": "Dio en el borde",
    table: "Rebotó fuera",
    off: "Fuera de la mesa",
    lost: "Se acabó el tiempo",
  },
} satisfies Translation<typeof text>;
