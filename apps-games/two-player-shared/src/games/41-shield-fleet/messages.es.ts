import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yourFleetWinsBang: "¡Gana tu flota!",
  fleetWinsBang: "¡Gana la flota de {name}!",
  yourFleetWins: "Gana tu flota",
  fleetWins: "Gana la flota de {name}",
  drawn: "Batalla empatada",
  getReady: "Prepárate",
  botDefends: "Aquí defiende el bot",
  slide: "Desliza para bloquear",
  bothFleets: "Las dos flotas, con tu barco y tu escudo abajo",
  yourHalf: "Tu mitad del mar, con tu barco y tu escudo abajo",
  hits: "Aciertos",
  blocks: "Bloqueos {count}",
} satisfies Translation<typeof text>;
