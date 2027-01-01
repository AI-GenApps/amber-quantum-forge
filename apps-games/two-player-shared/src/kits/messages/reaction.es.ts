import type { Translation } from "../../i18n";
import type { reactionText } from "./reaction";

export default {
  phases: { idle: "Atención", waiting: "Espera", cued: "¡Ya!", decided: "Fin" },
  tooEarly: "Muy pronto",
  fastest: "Más rápido",
  ratings: { lightning: "Rayo", sharp: "Veloz", steady: "Bien", slow: "Lento" },
} satisfies Translation<typeof reactionText>;
