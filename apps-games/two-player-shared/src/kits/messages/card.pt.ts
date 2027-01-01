import type { Translation } from "../../i18n";
import type { cardText } from "./card";

export default {
  you: "Você",
  rival: "Rival",
  row: "Linha",
  empty: "vazio",
  total: "Total",
  die: "Dado {n}",
  dieHeld: "Dado {n}, preso",
  roll: "Rolar ({left})",
  rollAgain: "Rolar de novo ({left})",
  faceDown: "Carta virada",
  notRolled: "Dado, não lançado",
  showing: "Dado mostrando {value}",
} satisfies Translation<typeof cardText>;
