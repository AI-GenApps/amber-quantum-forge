import type { Translation } from "../../i18n";
import type { resultsText } from "./results";

export default {
  count: { one: "{count} juego", other: "{count} juegos" },
  none: "Ningún juego coincide con “{query}”",
  clear: "Borrar la búsqueda",
  remove: "Quitar {game}",
  recent: "Juegos recientes",
  clearAll: "Borrar todo",
  suggested: "Juegos sugeridos",
} satisfies Translation<typeof resultsText>;
