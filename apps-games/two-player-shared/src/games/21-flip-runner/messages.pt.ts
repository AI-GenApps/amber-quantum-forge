import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youOutrun: "Você foi mais longe",
  outruns: "{name} foi mais longe que {other}",
  knockedOut: "Fora de combate",
  bothOut: "Os dois fora",
  youAreOut: "Você está fora",
  isOut: "{name} está fora",
  botRuns: "O bot corre aqui",
  tapFlip: "Toque: trocar parede",
  tapAnywhere: "Toque na tela",
  running: "Seu personagem está correndo, {metres} metros",
  runnerOut: "Seu personagem saiu, {metres} metros",
  run: "Correr",
  metres: "{metres} m",
  metresOut: "{metres} m (fora)",
  speed: "Veloc.",
} satisfies Translation<typeof text>;
