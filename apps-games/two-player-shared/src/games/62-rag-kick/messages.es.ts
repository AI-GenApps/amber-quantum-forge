import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  noGoal: "Sin goles: ronda empatada",
  youGoal: "¡Gol tuyo!",
  goal: "Gol de {name}",
  botHops: "Aquí salta el bot",
  pitch: "Cancha de Patada de trapo vista por {name}",
  arrow: "Flecha",
  forward: "Salto adelante",
  back: "Salto atrás",
} satisfies Translation<typeof text>;
