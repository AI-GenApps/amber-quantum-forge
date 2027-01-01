import type { Translation } from "../../i18n";
import type { favouritesText } from "./favourites";

export default {
  title: "Favoritos",
  empty: "Nenhum favorito ainda",
  hint: "Toque no coração de um jogo para guardá-lo aqui.",
  browse: "Ver jogos",
} satisfies Translation<typeof favouritesText>;
