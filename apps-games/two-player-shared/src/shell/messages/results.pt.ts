import type { Translation } from "../../i18n";
import type { resultsText } from "./results";

export default {
  count: { one: "{count} jogo", other: "{count} jogos" },
  none: "Nenhum jogo com “{query}”",
  clear: "Limpar a busca",
  remove: "Remover {game}",
  recent: "Jogos recentes",
  clearAll: "Limpar tudo",
  suggested: "Sugestões",
} satisfies Translation<typeof resultsText>;
