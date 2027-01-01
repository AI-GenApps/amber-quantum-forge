import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  player: "Jugador",
  getReady: "Prepárate",
  outOfTime: "Sin tiempo",
  ranOut: "{name} se quedó sin tiempo",
  missed: "Fallaste",
  cutOne: "Cortaste una caña",
  cutTwo: "Cortaste dos cañas",
  nameMissed: "{name} falló",
  lostOne: "Perdiste una caña",
  lostTwo: "Perdiste dos cañas",
  away: "Estrella en vuelo",
  incoming: "¡Ahí viene!",
  botAiming: "El bot apunta",
  swipeStar: "Desliza arriba desde la estrella",
  waitPlayer: "Espera su tiro",
  swipeMore: "Desliza arriba, más largo y rápido",
  canesSlash: "{name} {left}/{total}",
  canesOf: "{name} {left} de {total}",
  throwSlash: "Tiro {n}/{total}",
  throwOf: "Tiro {n} de {total}",
  field: "Campo de bambú: {own} cañas aquí, {rival} para {name}",
} satisfies Translation<typeof text>;
