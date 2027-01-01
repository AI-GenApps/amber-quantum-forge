import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  rollOff: "Desempate {n} de 3",
  frameShort: "F{frame}/{frames} · Bola {roll}",
  frame: "{frame}/{frames} · Bola {roll}",
  strike: "Strike!",
  spare: "Spare!",
  gutter: "Canaleta",
  noPins: "Nenhum pino",
  pins: { one: "{count} pino", other: "{count} pinos" },
  theirResult: "{name}: {result}",
  rolling: "Rolando",
  swipeFaster: "Deslize mais rápido",
  press: "Deslize para cima",
  lane: "Pista de boliche: {pins}",
  theirLane: "{name}",
  yourLane: "Sua pista",
} satisfies Translation<typeof text>;
