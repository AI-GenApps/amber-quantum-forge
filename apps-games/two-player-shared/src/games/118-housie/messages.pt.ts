import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  prizes: ["Cinco primeiros", "Linha de cima", "Linha do meio", "Linha de baixo", "Cartela cheia"],
  youClaimed: "Você levou: {prize}",
  claimedFirst: "{prize}: já levaram.",
  noReload: "Neste aparelho, as marcas somem ao recarregar.",
  called: "{count} / 90 sorteados",
  points: { one: "{count} pt", other: "{count} pts" },
  over: "Fim de jogo",
  lastCall: "Última chance · Peça a Cartela cheia",
  tapCalled: "Marque os sorteados · Peça um prêmio abaixo",
  watching: "Assistindo · Cartelas acima",
  needsCalls: "{prize}: faltam números.",
  reconnecting: "Reconectando · Tente de novo",
  unclaimed: "Sem vencedor",
  claim: "Pedir",
  open: "Livre",
} satisfies Translation<typeof text>;
