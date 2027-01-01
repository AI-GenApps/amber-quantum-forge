import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  drag: "Desliza a los lados para mover tu paleta",
  court: "Pista vista por {viewer}: {me} {mine}, {them} {theirs}, a {target}",
} satisfies Translation<typeof text>;
