import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  heat: { warm: "La papa está tibia", hot: "La papa quema", flaming: "La papa arde" },
  boom: "¡Bum! Muy lento",
  safe: "¡A salvo!",
  catch: "¡Atrápala!",
  inAir: "En el aire",
  holdTight: "Aguanta",
  fumble: "¡Se resbala!",
  tapGreen: "Toca en el verde",
  passes: "Pases",
  theirPasses: "Pases de {name}",
} satisfies Translation<typeof text>;
