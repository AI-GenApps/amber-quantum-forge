import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  won: "¡{goal} quesos! {winner}",
  botRuns: "Aquí corre el bot",
  dazed: "¡Mareo!",
  run: "CORRE",
  holdToRun: "Mantén y CORRE",
  yardYou: "El patio desde tu lado: {mine} quesos de este lado, {theirs} para {name}",
  yardSide: "El patio desde el lado de {side}: {mine} quesos de este lado, {theirs} para {name}",
  cheese: "Queso",
} satisfies Translation<typeof text>;
