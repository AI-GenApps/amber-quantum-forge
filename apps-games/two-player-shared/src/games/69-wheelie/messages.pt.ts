import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botLifting: "O bot vai empinar",
  hold: "Segure o acelerador! {seconds}s",
  botBalancing: "O bot se equilibra",
  holdUp: "Segure no alto!",
  wheelDown: "Roda no chão: {time}",
  looped: "Virou para trás: {time}",
  full: "Completo: {time}!",
  neverLifted: "Não empinou",
  yourBike: "Sua moto, frente a {degrees} graus, tempo empinando {time}",
  bike: "Moto de {name}, frente a {degrees} graus, tempo empinando {time}",
  botRides: "O bot pilota aqui",
  throttle: "ACELERAR",
  brake: "FREAR",
} satisfies Translation<typeof text>;
