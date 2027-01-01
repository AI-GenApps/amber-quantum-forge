import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  toppings: ["tomate", "champiñón", "albahaca", "queso", "anchoa", "salami"],
  add: "Añadir {topping}",
  rung: "Campana tocada",
  ring: "Toca la campana",
  watch: "Mira el orden: {shown} de {total}",
  build: "¡Arma tu pizza!",
  locked: "Enviada. Espera",
  theyRang: "¡{name} tocó! Termina y toca",
  buildIt: "Arma: {placed} de {total}",
  nobody: "Nadie puntúa",
  youTake: "¡Bien! Ganas la ronda",
  takes: "¡Bien! {name} gana la ronda",
  rangFirst: "Bien, pero {name} tocó antes",
  notQuite: "Casi",
  placed: "{name} lleva {placed} de {total}",
  youPlaced: "Llevas {placed} de {total}",
  rang: "tocó",
  pattern: "El orden",
  undo: "Quitar el último ingrediente",
  pizza: "Pizza con {placed} de {total} ingredientes",
} satisfies Translation<typeof text>;
