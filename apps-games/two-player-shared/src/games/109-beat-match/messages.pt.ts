import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  words: {
    perfect: "Perfeito",
    good: "Bom",
    early: "Cedo",
    late: "Tarde",
    miss: "Errou",
    wrong: "Botão errado",
  },
  youBeat: "Você está no ritmo",
  beat: "{name} está no ritmo",
  tapPads: "Toque nos botões no ritmo",
  streak: "{count} perfeitos seguidos",
  tap: "Toque no ritmo",
  stage: "No Ritmo, {mine} pontos a {theirs}",
} satisfies Translation<typeof text>;
