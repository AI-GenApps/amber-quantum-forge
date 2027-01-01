import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  youBasket: "Cesta sua",
  basketFor: "Cesta de {name}",
  liftThumb: "Solte!",
  hasBall: "{name} está com a bola",
  inAir: "Arremesso no ar",
  loose: "Pegue a bola solta",
  theirHalf: "A bola está do outro lado",
  court: "Quadra vista por {viewer}: {me} {mine} cestas, {them} {theirs}, ganha quem fizer 5",
  yourBaskets: "Suas cestas",
  theirBaskets: "Cestas de {name}",
  sideBaskets: "Cestas: {name}",
} satisfies Translation<typeof text>;
