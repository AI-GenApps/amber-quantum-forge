import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  drag: "Arraste para os lados para mover a raquete",
  court: "Quadra vista por {viewer}: {me} {mine}, {them} {theirs}, ganha quem chegar a {target}",
} satisfies Translation<typeof text>;
