import type { Translation } from "../../i18n";
import type { pregameText } from "./pregame";

export default {
  missing: "Este jogo não está no catálogo.",
  back: "Voltar",
  rules: "Regras",
  howTo: "Como jogar",
  gotIt: "Entendi",
  fingers: { one: "Usa {count} dedo de cada vez.", other: "Usa {count} dedos ao mesmo tempo." },
  fewTouches: {
    one: "Este aparelho informa {count} ponto de toque; o jogo pode ficar limitado.",
    other: "Este aparelho informa {count} pontos de toque; o jogo pode ficar limitado.",
  },
  createRoom: "Criar sala · 2–{n} jogadores",
  opponent: "Contra quem",
  play: "Jogar",
  friend: "vs Pessoa",
  bot: "vs Bot",
  twoPlayers: "Dois jogadores",
  solo: "Solo",
  noBot: "Este jogo ainda não tem bot.",
  tableSize: "Lugares à mesa",
  seats: { one: "{count} lugar", other: "{count} lugares" },
  match: "Partida",
  elimination: "Eliminação",
  hands: "5 mãos",
  computers: { one: "{count} bot · Dificuldade", other: "{count} bots · Dificuldade" },
  botLevel: "Nível do bot",
  levels: { 1: "Fácil", 2: "Médio", 3: "Difícil" },
  start: "Começar",
  withFriends: "Jogar em grupo",
} satisfies Translation<typeof pregameText>;
