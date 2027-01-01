import type { Translation } from "../i18n";
import type { recoverText } from "./recover";

export default {
  failed: "No se pudo cargar la pantalla. Reintenta para recargar.",
  offline: "Sin conexión. Reconéctate y reintenta.",
  interrupts: "Recargar puede interrumpir esta partida.",
  retry: "Reintentar",
  keep: "Seguir jugando",
} satisfies Translation<typeof recoverText>;
