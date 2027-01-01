import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  lastCar: "¡Queda tu auto!",
  youCrashed: "Chocaste",
  crashedName: "{name} chocó",
  crashed: "¡Choque!",
  botDrives: "Aquí conduce el bot",
  tap: "Toca izquierda o derecha",
  car: "Tu auto va en el carril {lane} de 3 tras {seconds} segundos",
} satisfies Translation<typeof text>;
