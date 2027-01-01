import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  bothHit: "Golpe doble. Se repite",
  lastStanding: "¡Quedas en pie!",
  youHit: "Te golpearon",
  hit: "Golpearon a {name}",
  botRuns: "Aquí corre el bot",
  jump: "Toca para saltar",
  landing: "Espera a caer",
  yourLane: "Tu carril: {cleared} obstáculos superados, {name} {theirs}",
  lane: "Carril de {side}: {cleared} obstáculos superados, {name} {theirs}",
  jumped: "Saltos",
  out: "fuera",
} satisfies Translation<typeof text>;
