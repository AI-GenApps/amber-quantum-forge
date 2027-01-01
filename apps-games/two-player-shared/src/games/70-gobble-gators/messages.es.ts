import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  fullTummy: "¡Panza llena!",
  isFull: "{name} se llenó",
  botGobbles: "Aquí come el bot",
  tapColour: "Toca tu color",
  pool: "Una piscina de bolas de colores con tu caimán abajo",
} satisfies Translation<typeof text>;
