import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botHas: "El bot tiene su cuchilla",
  botAway: "La cuchilla del bot vuela",
  slide: "Desliza para cubrirte, lanza hacia arriba",
  away: "Cuchilla en vuelo",
  reloading: "Recargando",
  field: "Campo de Duelo de cuchillas visto por {viewer}: {me} {mine} puntos, {them} {theirs}",
} satisfies Translation<typeof text>;
