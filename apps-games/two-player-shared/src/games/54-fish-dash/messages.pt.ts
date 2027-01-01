import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  coral: "Coral",
  blue: "Azul",
  botSwims: "O bot nada aqui",
  getReady: "Prepare-se",
  caughtBang: "Te pegaram!",
  ouch: "Ai, coral!",
  swim: "Passe pelas brechas!",
  drag: "Arraste para os lados",
  lane: "Raia vista por {viewer}: {swum} nadados, perseguidores {gap} atrás, {name} {rival}",
  caught: "fora",
  chasers: "Perigo {gap}",
} satisfies Translation<typeof text>;
