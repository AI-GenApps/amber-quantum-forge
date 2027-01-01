import type { Translation } from "../../i18n";
import type { playText } from "./play";

export default {
  getReady: "Prepárate",
  thinking: "Pensando...",
  waiting: "Espera",
  goAgain: "Juega otra vez",
  suddenDeath: "Muerte súbita",
  deadHeat: "Empate total",
  gotThereFirst: "{name} llegó antes",
  levelBell: "Empate al sonar la campana",
  waitForPlayer: "Espera su turno",
  botAiming: "El bot apunta",
  botThinking: "El bot piensa",
  points: "Puntos",
  player: "Jugador",
  time: "Tiempo",
  yourPoints: "Tus puntos",
  theirPoints: "Puntos de {name}",
  botPlays: "Aquí juega el bot",
} satisfies Translation<typeof playText>;
