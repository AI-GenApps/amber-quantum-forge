import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  tooSlow: "Tarde demais",
  correct: "Certo! +1",
  wrong: "Errado, {name} +1",
  youGot: "Ponto seu",
  got: "{name} acertou",
  youSlipped: "Você errou, +1",
  slipped: "{name} errou, +1",
} satisfies Translation<typeof text>;
