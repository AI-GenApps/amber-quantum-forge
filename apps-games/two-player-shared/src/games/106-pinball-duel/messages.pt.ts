import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  table: "Mesa de pinball vista por {viewer}: {me} {mine} pontos, {them} {theirs}",
  flip: "bater",
  youTable: "Você venceu a mesa",
  winsTable: "{name} venceu a mesa",
  botFlips: "O bot joga aqui",
  coming: "Lá vem a bola",
  tap: "Toque nos lados para bater",
} satisfies Translation<typeof text>;
