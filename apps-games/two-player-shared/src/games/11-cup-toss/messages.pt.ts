import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  allSquare: "Tudo igual",
  cleared: "Mesa limpa!",
  outTossed: "Arremessos superados",
  getReady: "Prepare-se",
  botThrowing: "O bot está jogando",
  botWaits: "O bot espera",
  inAir: "Bola no ar",
  swipeMore: "Deslize mais longo e rápido",
  tieBreak: "Desempate: um copo cada",
  ball: "Bola {n} de {total}: deslize",
  resultBy: "{name}: {result}",
  table: "Mesa: você tem {own} copos. {name}: {rival} copos.",
  cups: "Copos",
  results: {
    splash: "Splash!",
    "rim-in": "Na borda e dentro!",
    "rim-out": "Bateu na borda",
    table: "Quicou para fora",
    off: "Fora da mesa",
    lost: "Tempo esgotado",
  },
} satisfies Translation<typeof text>;
