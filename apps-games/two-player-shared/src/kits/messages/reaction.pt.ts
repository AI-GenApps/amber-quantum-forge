import type { Translation } from "../../i18n";
import type { reactionText } from "./reaction";

export default {
  phases: { idle: "Pronto", waiting: "Espere", cued: "Já!", decided: "Fim" },
  tooEarly: "Cedo demais",
  fastest: "Mais rápido",
  ratings: { lightning: "Relâmpago", sharp: "Afiado", steady: "Firme", slow: "Lento" },
} satisfies Translation<typeof reactionText>;
