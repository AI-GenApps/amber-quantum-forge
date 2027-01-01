import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  toppings: ["tomate", "cogumelo", "manjericão", "queijo", "anchova", "salame"],
  add: "Pôr {topping}",
  rung: "Sino tocado",
  ring: "Tocar o sino",
  watch: "Veja a ordem: {shown} de {total}",
  build: "Sua vez de montar!",
  locked: "Enviado. Aguarde",
  theyRang: "{name} tocou! Termine e toque",
  buildIt: "Monte: {placed} de {total}",
  nobody: "Ninguém pontua",
  youTake: "Certo! A rodada é sua",
  takes: "Certo! {name} levou a rodada",
  rangFirst: "Certo, mas {name} tocou antes",
  notQuite: "Quase",
  placed: "{name} pôs {placed} de {total}",
  youPlaced: "Você pôs {placed} de {total}",
  rang: "tocou",
  pattern: "A receita",
  undo: "Tirar o último ingrediente",
  pizza: "Pizza com {placed} de {total} ingredientes",
} satisfies Translation<typeof text>;
