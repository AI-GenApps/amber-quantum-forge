import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  wind: "Viento",
  windLevels: { none: "nulo", light: "leve", strong: "fuerte" },
  mat: "Tatami visto por {viewer}: {me} {mine} rondas, {them} {theirs}, viento {level}",
  youTipped: "Te volcaste",
  tipped: "{name} se volcó",
  youOff: "Saliste del tatami",
  off: "{name} salió del tatami",
  youHead: "Caíste de cabeza",
  head: "{name} cayó de cabeza",
  bothFell: "Cayeron ambos: sin punto",
  pushed: "Fuera del tatami",
  botHops: "Aquí salta el bot",
  hop: "¡Salta!",
  landing: "Cayendo",
  tilted: "Muy inclinado: espera",
  tap: "Toca donde sea para saltar",
} satisfies Translation<typeof text>;
