import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  tallest: "¡La torre más alta!",
  stackedMore: "{name} apiló más",
  dizzy: "¡Mareo!",
  botDrops: "Aquí suelta el bot",
  tap: "Toca para soltar el bloque",
  tower: "Tu torre tiene {blocks} bloques de alto y {points} puntos",
  perfect: "PERFECTO +3",
} satisfies Translation<typeof text>;
