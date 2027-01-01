import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  botRuns: "Aquí corre el bot",
  getReady: "Prepárate",
  keep: "¡Cuida la corona!",
  steal: "¡Tócale para robarla!",
  grab: "¡Toma la corona!",
  press: "Toca y desliza para correr",
  yard: "Patio visto por {viewer}: llevas {own}, {name} {rival} de 15 segundos",
} satisfies Translation<typeof text>;
