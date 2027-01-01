import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youBasket: "Canasta para ti",
  basketFor: "Canasta de {name}",
  liftThumb: "Levanta el pulgar para tirar",
  hasBall: "{name} tiene el balón",
  inAir: "Tiro en el aire",
  loose: "Atrapa el balón suelto",
  theirHalf: "El balón está en su mitad",
  court: "Cancha vista por {viewer}: {me} {mine} canastas, {them} {theirs}, a 5",
  yourBaskets: "Tus canastas",
  theirBaskets: "Canastas de {name}",
  sideBaskets: "Canastas de {name}",
} satisfies Translation<typeof text>;
