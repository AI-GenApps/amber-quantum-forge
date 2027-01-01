import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  yard: "Patio, llevas {points} de {goal} puntos",
  cleared: "Patio despejado",
  wallFell: "Cayó tu muralla",
  botFires: "Aquí dispara el bot",
  reloading: "Recargando",
  fullPower: "¡A tope, suelta!",
  liftToFire: "Suelta y dispara",
  holdToCharge: "Mantén y carga",
  firstTo: "A {goal}",
} satisfies Translation<typeof text>;
