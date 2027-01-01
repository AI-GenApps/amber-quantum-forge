import type { Translation } from "../../i18n";
import type { matchText } from "./match";

export default {
  paused: "Em pausa",
  resume: "Continuar",
  round: "Rodada {n}",
  go: "Já!",
  finalRound: "Última rodada",
  roundDone: "Fim da rodada {n}",
  over: "Fim da partida",
  rematch: "Revanche",
  home: "Início",
  exitLabel: "Segure para sair da partida",
  exitHint: "Segure para sair",
  exit: "Segure: sair",
  preparing: "Preparando a partida",
  loading: "Carregando tabuleiro e regras…",
  noGame: "Nenhum jogo chamado “{game}”.",
  cannotOpen: "Não foi possível abrir a partida. Comece de novo pela página do jogo.",
  cannotRestore: "Não foi possível recuperar a partida. Voltar aos jogos",
  retry: "Tentar de novo",
  back: "Voltar aos jogos",
  pass: "Passe o celular",
  passTo: "Passe o celular para {name}",
  yourTurn: "{name}, sua vez",
  ready: "Toque quando estiver com o celular",
  lookAway: "Entregue e olhe para o lado.",
} satisfies Translation<typeof matchText>;
