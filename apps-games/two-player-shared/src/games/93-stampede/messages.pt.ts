import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  bothHit: "Os dois bateram. De novo",
  lastStanding: "Só você ficou de pé!",
  youHit: "Você trombou",
  hit: "{name} trombou",
  botRuns: "O bot corre aqui",
  jump: "Toque para pular",
  landing: "Espere cair no chão",
  yourLane: "Sua raia: {cleared} obstáculos superados, {name} {theirs}",
  lane: "Raia de {side}: {cleared} obstáculos superados, {name} {theirs}",
  jumped: "Pulos",
  out: "fora",
} satisfies Translation<typeof text>;
