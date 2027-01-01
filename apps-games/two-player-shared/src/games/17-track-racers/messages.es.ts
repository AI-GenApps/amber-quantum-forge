import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  deadHeat: "Empate total",
  first: "¡Primero en la meta!",
  beaten: "Te ganaron en la meta",
  botOnGrid: "El bot está en la salida",
  holdToRev: "Mantén y acelera",
  spunOut: "¡Trompo!",
  botDrives: "Aquí conduce el bot",
  easy: "Suave en las curvas",
  holdToRace: "Mantén y corre",
  lapOf: "Vuelta {lap} de {total}",
  speed: "Veloc.",
  heat: "Calor",
  lap: "Vuelta",
  seconds: { one: "{count} segundo", other: "{count} segundos" },
} satisfies Translation<typeof text>;
