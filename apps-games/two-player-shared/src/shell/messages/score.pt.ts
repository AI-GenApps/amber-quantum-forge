import type { Translation } from "../../i18n";
import type { scoreText } from "./score";

export default {
  title: "Placar",
  note: "Toda partida em dupla conta aqui. Partidas contra o bot não.",
  board: "Placar do torneio",
  none: "Nenhuma partida ainda",
  played: { one: "{count} jogada", other: "{count} jogadas" },
  drawn: { one: "{count} empate", other: "{count} empates" },
  playedDrawn: "{played}, {drawn}",
  reset: "Zerar",
} satisfies Translation<typeof scoreText>;
