import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  locked: "Sem tocar",
  botSlashes: "O bot corta aqui",
  fruitOnly: "Corte só frutas",
  medallion: "O medalhão do centro mostra um ícone: corte só quando for uma fruta",
  falseTap: "Toque errado",
} satisfies Translation<typeof text>;
