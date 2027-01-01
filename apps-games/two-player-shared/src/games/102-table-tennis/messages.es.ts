import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  serve: "Tu saque. Desliza para mover la paleta",
  drag: "Desliza para mover tu paleta",
  point: "¡Punto!",
  pointTo: "Punto para {name}",
  table: "Mesa de tenis de mesa vista por {viewer}",
} satisfies Translation<typeof text>;
