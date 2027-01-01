import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  wind: "Vento",
  windLevels: { none: "nenhum", light: "fraco", strong: "forte" },
  mat: "Tatame visto por {viewer}: {me} {mine} rodadas, {them} {theirs}, vento {level}",
  youTipped: "Você tombou",
  tipped: "{name} tombou",
  youOff: "Você saiu do tatame",
  off: "{name} saiu do tatame",
  youHead: "Você caiu de cabeça",
  head: "{name} caiu de cabeça",
  bothFell: "Os dois caíram: sem ponto",
  pushed: "Fora do tatame no empurrão",
  botHops: "O bot pula aqui",
  hop: "Pule!",
  landing: "Caindo",
  tilted: "Muito torto: espere",
  tap: "Toque para pular",
} satisfies Translation<typeof text>;
