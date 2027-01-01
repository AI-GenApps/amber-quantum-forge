import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  first: "1.º",
  second: "2.º",
  botDrives: "Aquí conduce el bot",
  deadHeat: "Empate total",
  youWinRace: "Ganas la carrera",
  winsRace: "{name} gana la carrera",
  getReady: "Prepárate",
  drag: "Desliza para girar, suelta para frenar",
  circuit: "Circuito visto por {viewer}: {name} en la vuelta {lap} de {total}, {place}",
  lap: "Vuelta {lap}/{total}",
  rivalLap: "Vuelta de {name}",
} satisfies Translation<typeof text>;
