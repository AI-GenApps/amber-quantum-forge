import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botFlies: "Aquí vuela el bot",
  backIn: "Vuelves en {seconds}s",
  drag: "Desliza para guiar",
  field: "Campo de estrellas visto por {viewer}: tú {mine} estrellas, {name} {theirs}, a {target}",
} satisfies Translation<typeof text>;
