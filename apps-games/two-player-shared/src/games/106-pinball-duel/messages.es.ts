import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  table: "Mesa de pinball vista por {viewer}: {me} {mine} puntos, {them} {theirs}",
  flip: "pala",
  youTable: "Ganas la mesa",
  winsTable: "{name} gana la mesa",
  botFlips: "Aquí juega el bot",
  coming: "Viene la bola",
  tap: "Toca cada lado para mover las palas",
} satisfies Translation<typeof text>;
