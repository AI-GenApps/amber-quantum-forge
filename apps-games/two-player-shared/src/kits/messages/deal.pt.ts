import type { Translation } from "../../i18n";
import type { dealText } from "./deal";

export default {
  next: "Outra mão",
  deal: "Mão {n}",
  scored: "{name}: +{n}",
  left: "Pontos na mão",
  equal: "Mãos iguais. Sem pontos.",
  waiting: "Esperando {name}",
} satisfies Translation<typeof dealText>;
