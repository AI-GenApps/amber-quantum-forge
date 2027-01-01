import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  tie: "Empate en troncos",
  treeDown: "¡Árbol abajo!",
  felledFirst: "{name} taló antes su árbol",
  botChops: "Aquí tala el bot",
  dizzy: "¡Ay! Mareo",
  tap: "Toca izquierda o derecha",
  tree: "Tu árbol: {chopped} de {total} trozos cortados, {name} {theirs}",
  chopped: "Cortados",
} satisfies Translation<typeof text>;
