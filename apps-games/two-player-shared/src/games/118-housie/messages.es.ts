import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  prizes: ["Primeros cinco", "Línea de arriba", "Línea central", "Línea de abajo", "Cartón lleno"],
  youClaimed: "Cantaste {prize}",
  claimedFirst: "Ya cantaron {prize}.",
  noReload: "Las marcas se pierden al recargar en este dispositivo.",
  called: "{count} / 90 cantados",
  points: { one: "{count} pto", other: "{count} ptos" },
  over: "Fin de la partida",
  lastCall: "Último número · Canta Cartón lleno ya",
  tapCalled: "Marca los números · Canta un premio abajo",
  watching: "Observando · Cartones arriba",
  needsCalls: "A {prize} le faltan números.",
  reconnecting: "Reconectando · Reintenta",
  unclaimed: "Libre",
  claim: "Cantar",
  open: "Libre",
} satisfies Translation<typeof text>;
