import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  tallest: "Torre mais alta!",
  stackedMore: "{name} empilhou mais",
  dizzy: "Tontura!",
  botDrops: "O bot solta aqui",
  tap: "Toque para soltar o bloco",
  tower: "Sua torre tem {blocks} blocos de altura e {points} pontos",
  perfect: "PERFEITO +3",
} satisfies Translation<typeof text>;
