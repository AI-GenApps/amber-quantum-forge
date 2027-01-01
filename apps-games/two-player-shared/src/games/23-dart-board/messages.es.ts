import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  bull: "Diana",
  miss: "Fallo",
  bust: "Te pasaste",
  finish: "¡Cierre!",
  closest: "¿Más cerca?",
  getReady: "Prepárate",
  bustLost: "Te pasaste: turno perdido",
  busts: "{name} se pasa",
  youFinish: "¡Cierras!",
  nameFinish: "¡{name} cierra!",
  finishes: "{name} cierra",
  missedBoard: "Fuera de la diana",
  missed: "{name} falló",
  scored: "{name} anotó {points}",
  botAiming: "El bot apunta",
  liftToThrow: "Suelta para lanzar",
  pressToAim: "Toca y desliza para apuntar",
  waitPlayer: "Espera su tiro",
  board: "Diana de dardos: quedan {points}",
  sudden: "Muerte súbita",
  round: "R {n}/{total}",
  turnLost: "Turno perdido",
  turn: "Turno {points}",
} satisfies Translation<typeof text>;
