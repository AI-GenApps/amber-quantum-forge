import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youOutlast: "Aguantas más",
  outlasts: "{name} aguanta más",
  outOfSky: "Caída del cielo",
  bothOut: "Ambos fuera",
  youOut: "Quedas fuera",
  isOut: "{name} queda fuera",
  botFlies: "Aquí vuela el bot",
  flap: "Toca para aletear",
  anywhere: "Toca donde sea",
  birdFlying: "Tu ave vuela, {seconds} segundos en el aire",
  birdOut: "Tu ave quedó fuera, {seconds} segundos en el aire",
} satisfies Translation<typeof text>;
