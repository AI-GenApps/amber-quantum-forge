import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  drawn: "Partida empatada",
  botWins: "Gana el bot",
  botLoses: "Pierde el bot",
  botHops: "Aquí salta el bot",
  getReady: "Prepárate",
  dizzy: "¡Mareo! Espera",
  flick: "Toca para sacar la lengua",
  slide: "Desliza para moverte, toca para tirar",
  meadow: "Prado visto por {viewer}: {own} {ownPoints} puntos, {rival} {rivalPoints}, a {goal}",
  yourPoints: "Tus puntos",
  pointsOf: "Puntos de {name}",
} satisfies Translation<typeof text>;
