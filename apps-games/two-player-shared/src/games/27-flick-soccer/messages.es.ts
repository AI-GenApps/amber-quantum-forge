import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  getReady: "Prepárate",
  goalFor: "Gol de {name}",
  sliding: "Todo se desliza",
  settled: "Quieto",
  settledNext: "Quieto, otro tiro",
  waitPlayer: "Espera su tiro",
  botAiming: "El bot apunta",
  letGo: "Suelta para tirar",
  pullFurther: "Estira más",
  pullDisc: "Estira una ficha y suelta",
  pullDiscFurther: "Estira más la ficha",
  extra: "Extra {n}/{total}",
  flick: "Tiro {n}/{total}",
  pitch: "Cancha vista por {viewer}: {own} {ownGoals} goles, {rival} {rivalGoals}, a {target}",
  goals: "Goles de {name}",
} satisfies Translation<typeof text>;
