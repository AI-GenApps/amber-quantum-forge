import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepárate",
  equal: "Rutas iguales",
  goal: "¡Meta alcanzada!",
  shorter: "{name} tenía la ruta más corta",
  thinking: "Pensando...",
  waiting: "Espera",
  noWalls: "No quedan muros",
  overlap: "Los muros no pueden cruzarse",
  path: "Debe quedar un camino",
  step: "Paso",
  wall: "Muro",
  flat: "Acostado",
  upright: "Parado",
  moveOrWall: "Mover o muro",
  direction: "Posición del muro",
  walls: "Muros",
  board: "Tablero de Carrera de muros",
  stepTo: "Avanzar a fila {row}, columna {column}",
} satisfies Translation<typeof text>;
