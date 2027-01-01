import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  hint: "Monedas: un dedo. Billetes: dos.",
  table: "Mesa de Botín rápido vista por {viewer}",
  banked: "Guardado",
} satisfies Translation<typeof text>;
