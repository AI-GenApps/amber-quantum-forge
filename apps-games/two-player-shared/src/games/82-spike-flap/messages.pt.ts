import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youOutlast: "Você durou mais",
  outlasts: "{name} durou mais",
  outOfSky: "Fora do céu",
  bothOut: "Os dois fora",
  youOut: "Você está fora",
  isOut: "{name} está fora",
  botFlies: "O bot voa aqui",
  flap: "Toque para voar",
  anywhere: "Toque na tela",
  birdFlying: "Seu pássaro está voando há {seconds} segundos",
  birdOut: "Seu pássaro caiu após {seconds} segundos",
} satisfies Translation<typeof text>;
