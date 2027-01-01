import type { Translation } from "../../i18n";
import type { dealText } from "./deal";

export default {
  next: "Otra mano",
  deal: "Mano {n}",
  scored: "{name}: +{n}",
  left: "Puntos en mano",
  equal: "Manos iguales. Sin puntos.",
  waiting: "Esperando a {name}",
} satisfies Translation<typeof dealText>;
