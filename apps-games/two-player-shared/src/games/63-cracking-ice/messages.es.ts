import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  bothFell: "Cayeron ambos: sin punto",
  youFell: "¡Caíste!",
  fell: "¡{name} cayó!",
  drawn: "Empate: sin punto",
  botSlides: "Aquí patina el bot",
  keepMoving: "Muévete: el hielo se rompe",
  floorFull: "Pista de hielo entera con las dos focas",
  floorHalf: "Tu mitad del hielo, con tu foca abajo",
  reachable: "Casillas a tu alcance:",
} satisfies Translation<typeof text>;
