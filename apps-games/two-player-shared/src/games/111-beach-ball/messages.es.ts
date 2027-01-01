import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  replay: "Empate al final: se repite",
  roundTo: "¡Tiempo! La ronda es para {name}",
  goalFor: "Gol de {name}",
  botSwims: "Aquí nada el bot",
  drag: "Desliza para nadar, toca: impulso",
  lagoon:
    "Laguna vista por {viewer}: {me} {mine} goles, {them} {theirs}, quedan {seconds} segundos de ronda",
} satisfies Translation<typeof text>;
