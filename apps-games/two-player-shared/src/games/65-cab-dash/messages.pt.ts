import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  first: "Chegada em primeiro!",
  photo: "Decisão no photo finish",
  crossedFirst: "{name} chegou primeiro",
  crash: "Batida!",
  botDrives: "O bot dirige aqui",
  swipe: "Deslize: lados ou cima",
  cab: "Seu táxi está na faixa {lane} de 3, a {metres} metros da chegada",
  toGo: "m faltam",
} satisfies Translation<typeof text>;
