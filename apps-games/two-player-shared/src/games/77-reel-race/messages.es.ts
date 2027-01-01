import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  first: "¡Primero en 25!",
  botFishes: "Aquí pesca el bot",
  cast: "Toca para lanzar",
  casting: "Lanzando...",
  reel: "¡Toca rápido para recoger!",
  zapped: "¡Calambre! Espera...",
  comingHome: "Recogiendo el hilo",
  pond: "Tu estanque: {points} de {total} puntos",
} satisfies Translation<typeof text>;
