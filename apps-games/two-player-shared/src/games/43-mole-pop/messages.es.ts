import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  champion: "¡Campeonato topo!",
  beaten: "Te ganaron a 30",
  getReady: "Prepárate",
  botPlays: "Aquí juega el bot",
  pop: "Toca tu color",
  field: "Campo de topos: {points} de {total} puntos",
  points: "Puntos",
} satisfies Translation<typeof text>;
