import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  shrinksIn: "La pista se encoge en {seconds}s",
  shrinking: "La pista se encoge",
  botDrives: "Aquí conduce el bot",
  drag: "Desliza para girar. Saca a {name} de la pista",
  deck: "Pista de choques vista por {viewer}",
  water: "Pista de choques vista por {viewer}: {name} en el agua",
} satisfies Translation<typeof text>;
