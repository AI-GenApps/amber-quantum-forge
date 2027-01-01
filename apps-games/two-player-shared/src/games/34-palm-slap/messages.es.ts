import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  smack: "¡Zas! +1",
  slappedBy: "¡Manotazo! {name} +1",
  dodgedNoPoint: "Esquivado, sin punto",
  safe: "¡A salvo! Sin punto",
  theyFlinched: "¡Se asustaron! +1",
  flinched: "Susto en falso, {name} +1",
  theyFroze: "¡Se paralizaron! +1",
  froze: "Sin reacción, {name} +1",
  getReady: "Prepárate",
  botSlaps: "El bot pega",
  botDodges: "El bot esquiva",
  slap: "¡PEGA!",
  slapped: "¡Zas!",
  dodge: "¡QUITA!",
  dodged: "¡Esquivado!",
  hands: "Dos manos frente a frente. {status}",
  points: "Puntos",
} satisfies Translation<typeof text>;
