import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  target: "Diana: {points} puntos",
  total: "Total",
  sudden: "Muerte súbita",
  end: "Serie {n} de {total}",
  getReady: "Prepárate",
  youScored: "Anotaste {points}",
  scored: "{name} anotó {points}",
  missedBoard: "Fuera de la diana",
  missed: "{name} falló",
  botAiming: "El bot apunta",
  liftToShoot: "Suelta para tirar",
  pressToAim: "Toca y desliza para apuntar",
  waitPlayer: "Espera su tiro",
  closer: "¿Más cerca?",
  miss: "Fallo",
} satisfies Translation<typeof text>;
