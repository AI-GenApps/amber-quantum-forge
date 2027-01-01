import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  sharp: "¡Gran puntería!",
  outShot: "Te superaron",
  getReady: "Prepárate",
  nextHit: "El próximo acierto gana",
  reloading: "Recargando",
  botShoots: "Aquí dispara el bot",
  lock: "Toca para fijar el lado",
  fire: "Toca para disparar",
  range: "Campo: {points} de {total} puntos",
  points: "Puntos",
} satisfies Translation<typeof text>;
