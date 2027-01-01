import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepare-se",
  equal: "Caminhos iguais",
  goal: "Chegada alcançada!",
  shorter: "{name} tinha o caminho mais curto",
  thinking: "Pensando...",
  waiting: "Aguardando",
  noWalls: "Acabaram os muros",
  overlap: "Muros não podem se cruzar",
  path: "Tem que sobrar caminho",
  step: "Andar",
  wall: "Muro",
  flat: "Deitado",
  upright: "Em pé",
  moveOrWall: "Andar ou muro",
  direction: "Direção do muro",
  walls: "Muros",
  board: "Tabuleiro da Corrida de Muros",
  stepTo: "Andar para linha {row}, coluna {column}",
} satisfies Translation<typeof text>;
