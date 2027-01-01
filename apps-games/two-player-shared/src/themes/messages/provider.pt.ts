import type { Translation } from "../../i18n";
import type { providerText } from "./provider";

export default {
  appearance: "Aparência",
  featured: "Jogos em destaque",
  looks: { pop: "Pop", rush: "Rush", club: "Club", puff: "Puff", byte: "Byte" },
  versus: "Jogador 1　×　Jogador 2",
  failed: "Não foi possível carregar o visual. Tente de novo.",
  cancel: "Cancelar",
  retry: "Tentar de novo",
  apply: "Aplicar",
} satisfies Translation<typeof providerText>;
