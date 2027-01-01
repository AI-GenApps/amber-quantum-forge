import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  shrinksIn: "A pista encolhe em {seconds}s",
  shrinking: "A pista está encolhendo",
  botDrives: "O bot dirige aqui",
  drag: "Arraste para guiar. Empurre {name} para fora",
  deck: "Pista de bate-bate vista por {viewer}",
  water: "Pista de bate-bate vista por {viewer}: {name} na água",
} satisfies Translation<typeof text>;
