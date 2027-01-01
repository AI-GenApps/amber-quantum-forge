import type { Translation } from "../../i18n";
import type { cardText } from "./card";

export default {
  you: "Tú",
  rival: "Rival",
  row: "Fila",
  empty: "vacío",
  total: "Total",
  die: "Dado {n}",
  dieHeld: "Dado {n}, guardado",
  roll: "Tirar ({left} más)",
  rollAgain: "Volver a tirar ({left} más)",
  faceDown: "Carta boca abajo",
  notRolled: "Dado sin tirar",
  showing: "Dado en {value}",
} satisfies Translation<typeof cardText>;
