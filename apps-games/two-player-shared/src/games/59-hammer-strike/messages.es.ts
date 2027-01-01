import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  swing: "Golpe {n} de {total}",
  strongest: "El brazo más fuerte",
  beaten: "Te ganaron en fuerza",
  nextSoon: "Viene otro golpe",
  struck: "¡Golpe dado! Espera",
  botStrikes: "Aquí golpea el bot",
  tap: "Toca para golpear",
  gauge: "Medidor de fuerza, golpe {swing}, tienes {points} puntos",
  bell: "¡DING!",
  strike: "¡PEGA!",
  yourHit: "Tu golpe",
  hit: "Golpe de {name}",
  total: "Total",
} satisfies Translation<typeof text>;
