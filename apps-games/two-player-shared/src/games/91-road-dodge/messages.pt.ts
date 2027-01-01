import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  lastCar: "Último carro na pista!",
  youCrashed: "Você bateu",
  crashedName: "{name} bateu",
  crashed: "Bateu!",
  botDrives: "O bot dirige aqui",
  tap: "Toque num lado",
  car: "Seu carro está na faixa {lane} de 3 há {seconds} segundos",
} satisfies Translation<typeof text>;
