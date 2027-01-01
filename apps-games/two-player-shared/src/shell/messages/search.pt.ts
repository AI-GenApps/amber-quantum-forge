import type { Translation } from "../../i18n";
import type { searchText } from "./search";

export default {
  open: "Buscar jogos",
  dialog: "Achar um jogo",
  back: "Voltar",
  input: "Buscar jogos",
  clear: "Limpar busca",
  finding: "Buscando jogos…",
  failed: "Não foi possível carregar a busca. Confira a conexão e tente de novo.",
  retry: "Tentar de novo",
  newVersion: "Pode haver uma nova versão. Recarregue para atualizar.",
  rejoin: "Talvez você precise entrar na sala de novo.",
  reload: "Recarregar",
} satisfies Translation<typeof searchText>;
