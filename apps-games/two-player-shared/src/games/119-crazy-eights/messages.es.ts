import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  suits: ["Picas", "Corazones", "Diamantes", "Tréboles"],
  faces: ["Jota", "Reina", "Rey", "As"],
  card: "{rank} de {suit}",
  hint: "Iguala palo o número · El 8 es comodín",
  played: "{name} jugó {card}",
  drewCard: "{name} robó una carta",
  passed: "{name} pasó",
  notSent: "Jugada no enviada. Reintenta",
  chooseSuit: "Elige un palo",
  drew: "Robaste {card}",
  points: { one: "{count} pto", other: "{count} ptos" },
  last: "¡Última!",
  back: "Volver a la mano",
  draw: "Robar",
  pass: "Pasar",
  topCard: "Carta de arriba",
  stock: "Robar · {count}",
} satisfies Translation<typeof text>;
