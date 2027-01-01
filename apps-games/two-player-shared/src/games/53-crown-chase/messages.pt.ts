import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  botRuns: "O bot corre aqui",
  getReady: "Prepare-se",
  keep: "Proteja a coroa!",
  steal: "Encoste para roubar!",
  grab: "Pegue a coroa!",
  press: "Arraste para correr",
  yard: "Pátio visto por {viewer}: você segurou {own}, {name} {rival} de 15 segundos",
} satisfies Translation<typeof text>;
