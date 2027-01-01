import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  botFlies: "O bot voa aqui",
  backIn: "Volta em {seconds}s",
  drag: "Arraste para guiar",
  field:
    "Campo de estrelas visto por {viewer}: você {mine} estrelas, {name} {theirs}, ganha quem chegar a {target}",
} satisfies Translation<typeof text>;
