import type { Translation } from "../../../../i18n";
import type { boardText } from "./board";

export default {
  held: "Guardado",
  deck: "Mazo · {n}",
  draw: "Robar",
  played: "Jugada",
  goal: "Meta · {name}",
  pips: {
    one: "{name} · {count} punto · {bar} en barra",
    other: "{name} · {count} puntos · {bar} en barra",
  },
  roll: "Tirar",
  blocked: "Bloqueado",
  leftDice: "Quedan {dice}",
  borneOff: "Fuera",
  names: {
    "wall-dash": "Tablero de Carrera de muros",
    "pair-flip": "Tablero de Parejas",
    "dot-bloom": "Tablero de Puntos en flor",
    "card-chase": "Tablero de Carrera de cartas",
    "dice-sheet-2": "Tablero de Planilla de dados 2",
    "shut-the-box": "Tablero de Cierra la caja",
    backgammon: "Tablero de backgammon",
  },
  red: "Rojo",
  blue: "Azul",
} satisfies Translation<typeof boardText>;
