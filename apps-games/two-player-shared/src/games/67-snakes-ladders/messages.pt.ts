import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youReached: "Você chegou à 100!",
  reached: "{name} chegou à 100",
  youRolled: "Você tirou {roll}",
  rolled: "{name} tirou {roll}",
  youLadder: "Você tirou {roll}: escada até {to}",
  ladder: "{name} tirou {roll}: escada até {to}",
  youSnake: "Você tirou {roll}: cobra até {to}",
  snake: "{name} tirou {roll}: cobra até {to}",
  yourRoll: "Sua jogada",
  rollOf: "Vez de {name}",
  botRolls: "O bot joga",
  roll: "Rolar",
  done: "Fim",
  wait: "Aguarde",
  board: "Tabuleiro de Cobras e Escadas",
  start: "Início",
  atStart: "início",
} satisfies Translation<typeof text>;
