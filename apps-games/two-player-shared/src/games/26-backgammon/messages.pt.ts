import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  playSame: "Jogue {die} x{count}",
  playTwo: "Jogue {first} e {second}",
  drawOnPips: "Empate na contagem",
  youWinPips: "Você vence na contagem",
  winsPips: "{name} vence na contagem",
  youWinPipsBang: "Você vence na contagem!",
  winsPipsBang: "{name} vence na contagem!",
  getReady: "Prepare-se",
  botRolling: "O bot joga os dados",
  botMoving: "O bot está movendo",
  yourRoll: "Sua jogada",
  tapSpot: "Toque numa casa marcada",
  noMove: "Sem jogada possível",
  bearOff: "Retirar",
  bar: "Barra, {count} peças",
  point: "Casa {n}",
  pickUp: "Pegar em: {spot}",
  moveTo: "Mover para: {spot}",
  swapDie: "Trocar dados, dado {n}",
  die: "Dado {n}",
  roll: "Rolar",
  board: "Tabuleiro de gamão",
} satisfies Translation<typeof text>;
