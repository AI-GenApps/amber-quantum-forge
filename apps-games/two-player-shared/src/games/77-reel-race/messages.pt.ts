import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  first: "Primeiro a fazer 25!",
  botFishes: "O bot pesca aqui",
  cast: "Toque para lançar",
  casting: "Lançando...",
  reel: "Toque rápido para puxar!",
  zapped: "Choque! Espere...",
  comingHome: "Linha voltando",
  pond: "Seu lago: {points} de {total} pontos",
} satisfies Translation<typeof text>;
