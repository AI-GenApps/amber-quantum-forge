import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  play: "Jugar",
  left: "Izq. · {n}",
  right: "Der. · {n}",
  draw: "Robar ({n})",
  pass: "Pasar",
  mustDraw: "Nada encaja. Roba una ficha.",
  mustPass: "Nada encaja. Pasa.",
  drew: "{name} robó una ficha.",
  passed: "{name} pasó.",
  blocked: "Cierre",
  hand: "Tus fichas",
  tile: "{a} y {b}",
  rival: "Fichas de {name}: {n}.",
  chain: "Fichas en la cadena: {n}. Izquierda {a}, derecha {b}.",
  empty: "Todavía no hay fichas en la mesa.",
} satisfies Translation<typeof text>;
