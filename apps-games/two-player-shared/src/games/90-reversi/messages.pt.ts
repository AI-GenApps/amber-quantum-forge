import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  level: "Empate nos discos",
  moreYou: "Mais discos, você venceu",
  more: "Mais discos, {name} venceu",
  passing: "Sem jogada, passando",
  theyPass: "{name} passou, jogue de novo",
  discs: "Discos",
  board: "Tabuleiro de Reversi, lado de {name}",
  square: "Linha {row}, coluna {column}, {what}",
  playable: "jogável",
  empty: "vazia",
  redDisc: "disco vermelho",
  blueDisc: "disco azul",
} satisfies Translation<typeof text>;
