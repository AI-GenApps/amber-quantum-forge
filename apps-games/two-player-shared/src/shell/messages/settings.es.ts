import type { Translation } from "../../i18n";
import type { settingsText } from "./settings";

export default {
  title: "Ajustes",
  back: "Atrás",
  profile: "Perfil y clave de acceso",
  appearance: "Apariencia",
  performance: "Rendimiento",
  help: "Privacidad y ayuda",
  language: "Idioma",
  automatic: "Automático",
  automaticNow: "Automático · {language}",
  languageNote: "Automático usa los idiomas de este dispositivo.",
  sound: "Sonido",
  haptics: "Vibración",
  motion: "Menos movimiento",
  mode: "Modo de juego",
  rate: "Fotogramas",
  rateCap: "Límite de fotogramas",
  fps: "{n} fps",
  rateNote: "30 fps ahorra batería. El juego siempre calcula 60 pasos por segundo.",
  privacy: "Privacidad del juego",
  support: "Ayuda y soporte",
  online:
    "Las partidas en un teléfono funcionan sin conexión. Las funciones en línea necesitan internet.",
  offline: "Todo queda en este dispositivo. La app no se conecta a la red.",
} satisfies Translation<typeof settingsText>;
