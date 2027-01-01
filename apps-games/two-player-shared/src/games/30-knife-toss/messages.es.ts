import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  master: "¡Maestría total!",
  outChopped: "Te superaron",
  getReady: "Prepárate",
  nextBlade: "El próximo cuchillo gana",
  nextLog: "Viene otro tronco",
  botThrows: "Aquí lanza el bot",
  tapThrow: "Toca para lanzar",
  log: "Tronco {n}: tienes {points} de {total} puntos",
  points: "Puntos",
  spacing: "Cada cuchillo necesita {degrees} grados de madera libre.",
} satisfies Translation<typeof text>;
