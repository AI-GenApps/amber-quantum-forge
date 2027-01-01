import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botDodges: "O bot desvia aqui",
  ouch: "Ai!",
  swipe: "Deslize para pular",
  floor: "Piso de espinhos visto por {viewer}, sobreviveu a {waves} ondas",
  waves: "Ondas",
} satisfies Translation<typeof text>;
