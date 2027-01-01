import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  serve: "Seu saque. Arraste para mover a raquete",
  drag: "Arraste para mover a raquete",
  point: "Ponto!",
  pointTo: "Ponto de {name}",
  table: "Mesa de tênis de mesa vista por {viewer}",
} satisfies Translation<typeof text>;
