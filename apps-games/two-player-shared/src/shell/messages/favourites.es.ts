import type { Translation } from "../../i18n";
import type { favouritesText } from "./favourites";

export default {
  title: "Favoritos",
  empty: "Aún no hay favoritos",
  hint: "Toca el corazón de un juego para guardarlo aquí.",
  browse: "Ver juegos",
} satisfies Translation<typeof favouritesText>;
