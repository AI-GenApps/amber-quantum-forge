import type { Translation } from "../../i18n";
import type { resultText } from "./result";

export default {
  youWin: "Você venceu!",
  wins: "{name} venceu!",
} satisfies Translation<typeof resultText>;
