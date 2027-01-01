import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  play: "Jogar",
  left: "Esq. · {n}",
  right: "Dir. · {n}",
  draw: "Comprar ({n})",
  pass: "Passar",
  mustDraw: "Nada encaixa. Compre uma peça.",
  mustPass: "Nada encaixa. Passe.",
  drew: "{name} comprou uma peça.",
  passed: "{name} passou.",
  blocked: "Jogo fechado",
  hand: "Suas peças",
  tile: "{a} e {b}",
  rival: "Peças de {name}: {n}.",
  chain: "Peças na corrente: {n}. Esquerda {a}, direita {b}.",
  empty: "Ainda não há peças na mesa.",
} satisfies Translation<typeof text>;
