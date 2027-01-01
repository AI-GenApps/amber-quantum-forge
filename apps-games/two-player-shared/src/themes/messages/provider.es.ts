import type { Translation } from "../../i18n";
import type { providerText } from "./provider";

export default {
  appearance: "Apariencia",
  featured: "Juegos destacados",
  looks: { pop: "Pop", rush: "Rush", club: "Club", puff: "Puff", byte: "Byte" },
  versus: "Jugador 1　×　Jugador 2",
  failed: "No se pudo cargar el estilo. Reintenta.",
  cancel: "Cancelar",
  retry: "Reintentar",
  apply: "Aplicar",
} satisfies Translation<typeof providerText>;
