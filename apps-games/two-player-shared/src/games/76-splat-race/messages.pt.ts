import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  drawn: "Rodada empatada",
  youPainted: "Você pintou mais!",
  painted: "{name} pintou mais",
  paintedMine: "{name} pintou mais!",
  botPaints: "O bot pinta aqui",
  drag: "Arraste para pintar",
  board: "Quadro de tinta visto por {viewer}: {mine} por cento seu, {theirs} por cento de {name}",
} satisfies Translation<typeof text>;
