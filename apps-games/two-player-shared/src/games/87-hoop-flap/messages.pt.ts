import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  court: "Sua quadra: {mine} cestas de {total}, {name} {theirs}",
  baskets: "Cestas",
  first: "Primeiro a fazer {goal}!",
  botFlaps: "O bot joga aqui",
  flap: "Toque para subir",
} satisfies Translation<typeof text>;
