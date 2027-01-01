import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  die: "Dado, não lançado",
  dieShowing: "Dado mostrando {value}",
  draw: "Empate na rodada",
  youRound: "Você venceu a rodada",
  round: "{name} venceu a rodada",
  theyStuck: "{name} ficou sem jogada",
  youStuck: "Sem jogada: fim da sua vez",
  botRolling: "O bot joga os dados",
  botShutting: "O bot está fechando",
  roll: "Sua vez: role os dados",
  shutUp: "Feche peças que somem {total}",
  cannot: "Não dá para formar {total}",
  toBeat: "Placar a bater: {score}",
  open: "Abertas: {sum}",
  rollButton: "ROLAR",
  shutButton: "Fechar",
  tileShut: "Peça {tile}, fechada",
  tilePicked: "Peça {tile}, marcada",
  tileOpen: "Peça {tile}, aberta",
  rail: "{name}: {total} em aberto",
} satisfies Translation<typeof text>;
