import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  deadHeat: "Empate na linha",
  first: "Chegada em primeiro!",
  beaten: "Derrota na linha",
  botOnGrid: "O bot está no grid",
  holdToRev: "Segure: acelerar",
  spunOut: "Rodou!",
  botDrives: "O bot dirige aqui",
  easy: "Devagar nas curvas",
  holdToRace: "Segure: correr",
  lapOf: "Volta {lap} de {total}",
  speed: "Veloc.",
  heat: "Calor",
  lap: "Volta",
  seconds: { one: "{count} segundo", other: "{count} segundos" },
} satisfies Translation<typeof text>;
