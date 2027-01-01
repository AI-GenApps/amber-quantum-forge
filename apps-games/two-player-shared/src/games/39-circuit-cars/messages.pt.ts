import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  first: "1º",
  second: "2º",
  botDrives: "O bot dirige aqui",
  deadHeat: "Empate na linha",
  youWinRace: "Você venceu a corrida",
  winsRace: "{name} venceu a corrida",
  getReady: "Prepare-se",
  drag: "Arraste: guiar. Solte: frear",
  circuit: "Circuito visto por {viewer}: {name} na volta {lap} de {total}, {place}",
  lap: "Volta {lap}/{total}",
  rivalLap: "Volta: {name}",
} satisfies Translation<typeof text>;
