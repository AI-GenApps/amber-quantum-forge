import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  tie: "Empate nos troncos",
  treeDown: "Madeira! Árvore no chão",
  felledFirst: "{name} derrubou a árvore antes",
  botChops: "O bot corta aqui",
  dizzy: "Ai! Tontura",
  tap: "Toque num lado",
  tree: "Sua árvore: {chopped} de {total} partes cortadas, {name} {theirs}",
  chopped: "Cortadas",
} satisfies Translation<typeof text>;
