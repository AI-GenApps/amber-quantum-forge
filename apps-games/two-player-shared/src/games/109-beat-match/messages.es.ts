import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  words: {
    perfect: "Perfecto",
    good: "Bien",
    early: "Pronto",
    late: "Tarde",
    miss: "Fallo",
    wrong: "Botón errado",
  },
  youBeat: "Llevas el ritmo",
  beat: "{name} lleva el ritmo",
  tapPads: "Toca los botones al ritmo",
  streak: "{count} perfectos seguidos",
  tap: "Toca al ritmo",
  stage: "Al ritmo, {mine} puntos a {theirs}",
} satisfies Translation<typeof text>;
