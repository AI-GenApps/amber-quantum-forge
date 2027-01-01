import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  level: "Iguales en puntos",
  youWinRace: "Ganas la carrera",
  winsRace: "{name} gana la carrera",
  getReady: "Prepárate",
  pickThree: "Elige tres cartas ({n}/3)",
  youClaimed: "Pediste",
  claimed: "{name} pidió",
  youFound: "Hallaste un trío, +1",
  found: "{name} halló un trío, +1",
  youMissed: "Fallaste, -1",
  missed: "{name} falló, -1",
  notTrio: "No es trío, espera",
  claimFirst: "Primero toca Pedir",
  pick3: "Elige 3",
  nameClaim: "{name} pide",
  wait: "Espera",
  claim: "Pedir",
  points: "Puntos",
  to: "a {points}",
  card: "{count} {shape} {tint} {fill}",
  fills: { outline: "sin relleno", solid: "con relleno", striped: "con rayas" },
  tints: { coral: "coral", teal: "turquesa", violet: "violeta" },
  shapes: {
    crescent: { one: "medialuna", other: "medialunas" },
    hexagon: { one: "hexágono", other: "hexágonos" },
    star: { one: "estrella", other: "estrellas" },
  },
} satisfies Translation<typeof text>;
