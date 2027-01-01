import type { Translation } from "../../i18n";
import type { matchText } from "./match";

export default {
  paused: "En pausa",
  resume: "Seguir",
  round: "Ronda {n}",
  go: "¡Ya!",
  finalRound: "Última ronda",
  roundDone: "Fin de la ronda {n}",
  over: "Fin de la partida",
  rematch: "Revancha",
  home: "Inicio",
  exitLabel: "Mantén presionado para salir de la partida",
  exitHint: "Mantén presionado",
  exit: "Mantén: salir",
  preparing: "Preparando la partida",
  loading: "Cargando tablero y reglas…",
  noGame: "No hay ningún juego llamado “{game}”.",
  cannotOpen: "No se pudo abrir la partida. Empieza otra vez desde la página del juego.",
  cannotRestore: "No se pudo recuperar la partida. Volver a los juegos",
  retry: "Reintentar",
  back: "Volver a los juegos",
  pass: "Pasa el teléfono",
  passTo: "Pasa el teléfono a {name}",
  yourTurn: "{name}, te toca",
  ready: "Toca cuando tengas el teléfono",
  lookAway: "Entrégalo y mira a otro lado.",
} satisfies Translation<typeof matchText>;
