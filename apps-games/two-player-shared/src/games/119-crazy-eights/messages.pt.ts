import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  suits: ["Espadas", "Copas", "Ouros", "Paus"],
  faces: ["Valete", "Dama", "Rei", "Ás"],
  card: "{rank} de {suit}",
  hint: "Combine naipe ou valor · Oito é coringa",
  played: "{name} jogou {card}",
  drewCard: "{name} comprou uma carta",
  passed: "{name} passou",
  notSent: "Jogada não enviada. Tente de novo",
  chooseSuit: "Escolha um naipe",
  drew: "Você comprou {card}",
  points: { one: "{count} pt", other: "{count} pts" },
  last: "Última!",
  back: "Voltar à mão",
  draw: "Comprar",
  pass: "Passar",
  topCard: "Carta da mesa",
  stock: "Comprar · {count}",
} satisfies Translation<typeof text>;
