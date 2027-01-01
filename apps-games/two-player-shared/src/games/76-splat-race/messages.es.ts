import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  drawn: "Ronda empatada",
  youPainted: "¡Pintaste más!",
  painted: "{name} pintó más",
  paintedMine: "¡{name} pintó más!",
  botPaints: "Aquí pinta el bot",
  drag: "Toca y desliza para pintar",
  board:
    "Tablero de pintura visto por {viewer}: {mine} por ciento tuyo, {theirs} por ciento {name}",
} satisfies Translation<typeof text>;
