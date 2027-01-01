import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  won: "{goal} queijos! {winner}",
  botRuns: "O bot corre aqui",
  dazed: "Tontura!",
  run: "CORRER",
  holdToRun: "Segure: CORRER",
  yardYou: "O quintal do seu lado: {mine} queijos deste lado, {theirs} de {name}",
  yardSide: "O quintal do lado {side}: {mine} queijos deste lado, {theirs} de {name}",
  cheese: "Queijos",
} satisfies Translation<typeof text>;
