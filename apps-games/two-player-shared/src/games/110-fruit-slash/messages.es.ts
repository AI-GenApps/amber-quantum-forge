import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  locked: "Sin turno",
  botSlashes: "Aquí corta el bot",
  fruitOnly: "Corta solo frutas",
  medallion: "El medallón del centro muestra un icono: corta solo si es una fruta",
  falseTap: "Toque en falso",
} satisfies Translation<typeof text>;
