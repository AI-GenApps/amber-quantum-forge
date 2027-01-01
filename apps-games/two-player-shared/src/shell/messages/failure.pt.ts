import type { Translation } from "../../i18n";
import type { failureText } from "./failure";

export default {
  failed: "Algo deu errado neste jogo.",
  back: "Voltar",
} satisfies Translation<typeof failureText>;
