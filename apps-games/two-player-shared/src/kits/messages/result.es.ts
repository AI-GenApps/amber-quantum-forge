import type { Translation } from "../../i18n";
import type { resultText } from "./result";

export default { youWin: "¡Ganas!", wins: "¡Gana {name}!" } satisfies Translation<
  typeof resultText
>;
