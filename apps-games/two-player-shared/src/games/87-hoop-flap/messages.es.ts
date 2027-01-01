import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  court: "Tu cancha: {mine} canastas de {total}, {name} {theirs}",
  baskets: "Canastas",
  first: "¡A {goal}!",
  botFlaps: "Aquí juega el bot",
  flap: "Toca para aletear",
} satisfies Translation<typeof text>;
