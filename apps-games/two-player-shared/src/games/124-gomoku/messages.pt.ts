import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yours: "Sua pedra",
  place: "Colocar",
  pick: "Toque um ponto",
  taken: "Esse ponto está ocupado.",
  left: "Mover para a esquerda",
  right: "Mover para a direita",
  up: "Mover para cima",
  down: "Mover para baixo",
  board: "Tabuleiro de 15 por 15",
  empty: "Linha {row}, coluna {column}, vazio",
  stone: "Linha {row}, coluna {column}, {name}",
  last: "{name}: linha {row}, coluna {column}",
} satisfies Translation<typeof text>;
