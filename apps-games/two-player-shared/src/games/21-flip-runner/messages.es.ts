import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youOutrun: "Les ganas la carrera",
  outruns: "{name} deja atrás a {other}",
  knockedOut: "Fuera",
  bothOut: "Ambos fuera",
  youAreOut: "Quedas fuera",
  isOut: "{name} queda fuera",
  botRuns: "Aquí corre el bot",
  tapFlip: "Toca para cambiar de pared",
  tapAnywhere: "Toca donde sea",
  running: "Tu corredor avanza, {metres} metros",
  runnerOut: "Tu corredor quedó fuera, {metres} metros",
  run: "Corre",
  metres: "{metres} m",
  metresOut: "{metres} m (fuera)",
  speed: "Veloc.",
} satisfies Translation<typeof text>;
