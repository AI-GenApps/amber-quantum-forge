import type { Translation } from "../../i18n";
import type { searchText } from "./search";

export default {
  open: "Buscar juegos",
  dialog: "Buscar un juego",
  back: "Atrás",
  input: "Buscar juegos",
  clear: "Borrar búsqueda",
  finding: "Buscando juegos…",
  failed: "No se pudo cargar la búsqueda. Revisa tu conexión y reintenta.",
  retry: "Reintentar",
  newVersion: "Puede haber una versión nueva. Recarga para actualizar.",
  rejoin: "Quizá tengas que volver a entrar a la sala.",
  reload: "Recargar",
} satisfies Translation<typeof searchText>;
