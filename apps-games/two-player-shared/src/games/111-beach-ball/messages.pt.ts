import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  replay: "Empate no apito: de novo",
  roundTo: "Tempo! Rodada de {name}",
  goalFor: "Gol de {name}",
  botSwims: "O bot nada aqui",
  drag: "Arraste para nadar, toque para disparar",
  lagoon:
    "Lagoa vista por {viewer}: {me} {mine} gols, {them} {theirs}, faltam {seconds} segundos na rodada",
} satisfies Translation<typeof text>;
