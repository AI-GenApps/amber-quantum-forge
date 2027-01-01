import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  botSwims: "Aquí nada el bot",
  getReady: "Prepárate",
  caughtBang: "¡Fuera!",
  ouch: "¡Ay, coral!",
  swim: "¡Nada por los huecos!",
  drag: "Desliza a los lados",
  lane: "Carril visto por {viewer}: {swum} nadados, cazadores a {gap}, {name} {rival}",
  caught: "fuera",
  chasers: "Cazadores {gap}",
} satisfies Translation<typeof text>;
