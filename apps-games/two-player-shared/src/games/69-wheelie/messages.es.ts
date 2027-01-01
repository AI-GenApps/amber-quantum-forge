import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botLifting: "El bot arranca",
  hold: "¡Mantén el acelerador! {seconds}s",
  botBalancing: "El bot hace equilibrio",
  holdUp: "¡Aguanta arriba!",
  wheelDown: "Rueda abajo a los {time}",
  looped: "Vuelco a los {time}",
  full: "¡Completo {time}!",
  neverLifted: "No llegó a levantar",
  yourBike: "Tu moto, frente a {degrees} grados, tiempo en una rueda {time}",
  bike: "Moto de {name}, frente a {degrees} grados, tiempo en una rueda {time}",
  botRides: "Aquí conduce el bot",
  throttle: "ACELERAR",
  brake: "FRENAR",
} satisfies Translation<typeof text>;
