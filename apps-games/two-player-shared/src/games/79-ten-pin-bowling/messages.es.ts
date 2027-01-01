import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  rollOff: "Desempate {n} de 3",
  frameShort: "T{frame}/{frames} · Tiro {roll}",
  frame: "{frame}/{frames} · Tiro {roll}",
  strike: "¡Strike!",
  spare: "¡Spare!",
  gutter: "Al canal",
  noPins: "Ningún pino",
  pins: { one: "{count} pino", other: "{count} pinos" },
  theirResult: "{name}: {result}",
  rolling: "Rodando",
  swipeFaster: "¡Desliza más rápido!",
  press: "Toca y desliza arriba",
  lane: "Pista de boliche: {pins}",
  theirLane: "Pista de {name}",
  yourLane: "Tu pista",
} satisfies Translation<typeof text>;
