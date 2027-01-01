import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  playSame: "Juega {die} x{count}",
  playTwo: "Juega {first} y {second}",
  drawOnPips: "Empate en puntos",
  youWinPips: "Ganas por puntos",
  winsPips: "{name} gana por puntos",
  youWinPipsBang: "¡Ganas por puntos!",
  winsPipsBang: "¡{name} gana por puntos!",
  getReady: "Prepárate",
  botRolling: "El bot tira los dados",
  botMoving: "El bot mueve",
  yourRoll: "Tu tirada",
  tapSpot: "Toca un punto marcado",
  noMove: "No hay jugada",
  bearOff: "Sacar",
  bar: "Barra, {count} fichas",
  point: "Punto {n}",
  pickUp: "Tomar de {spot}",
  moveTo: "Mover a {spot}",
  swapDie: "Cambiar dados, dado {n}",
  die: "Dado {n}",
  roll: "Tirar",
  board: "Tablero de backgammon",
} satisfies Translation<typeof text>;
