import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  first: "¡Primero en llegar!",
  photo: "Final de foto",
  crossedFirst: "{name} llegó antes",
  crash: "¡Choque!",
  botDrives: "Aquí conduce el bot",
  swipe: "Desliza a los lados o arriba",
  cab: "Tu taxi va en el carril {lane} de 3, a {metres} metros de la meta",
  toGo: "m por hacer",
} satisfies Translation<typeof text>;
