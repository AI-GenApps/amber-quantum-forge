import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  level: "Empate nos pontos",
  youWinRace: "Você venceu a disputa",
  winsRace: "{name} venceu a disputa",
  getReady: "Prepare-se",
  pickThree: "Escolha três cartas ({n}/3)",
  youClaimed: "Você pediu",
  claimed: "{name} pediu",
  youFound: "Você achou um trio, +1",
  found: "{name} achou um trio, +1",
  youMissed: "Você errou, -1",
  missed: "{name} errou, -1",
  notTrio: "Não é trio, espere",
  claimFirst: "Aperte Achei antes",
  pick3: "Marque 3",
  nameClaim: "Vez de {name}",
  wait: "Espere",
  claim: "Achei",
  points: "Pontos",
  to: "até {points}",
  card: "{count} {shape}, {fill}, {tint}",
  fills: { outline: "contorno", solid: "preenchido", striped: "listrado" },
  tints: { coral: "coral", teal: "verde-água", violet: "violeta" },
  shapes: {
    crescent: { one: "meia-lua", other: "meias-luas" },
    hexagon: { one: "hexágono", other: "hexágonos" },
    star: { one: "estrela", other: "estrelas" },
  },
} satisfies Translation<typeof text>;
