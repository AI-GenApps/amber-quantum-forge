import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  smack: "Plaft! +1",
  slappedBy: "Tapa! {name} +1",
  dodgedNoPoint: "Desviou, sem ponto",
  safe: "A salvo! Sem ponto",
  theyFlinched: "Tirou à toa! +1",
  flinched: "Tirou à toa, {name} +1",
  theyFroze: "Nem se mexeu! +1",
  froze: "Sem reação, {name} +1",
  getReady: "Prepare-se",
  botSlaps: "O bot bate",
  botDodges: "O bot desvia",
  slap: "BATA!",
  slapped: "Bateu!",
  dodge: "DESVIE!",
  dodged: "Desviou!",
  hands: "Duas mãos frente a frente. {status}",
  points: "Pontos",
} satisfies Translation<typeof text>;
