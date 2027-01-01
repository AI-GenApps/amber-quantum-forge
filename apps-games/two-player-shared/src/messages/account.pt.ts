import type { Translation } from "../i18n";
import type { accountText } from "./account";

export default {
  label: "Conta de jogador",
  yourProfile: "Seu perfil de jogador",
  devices: "Jogue em vários aparelhos",
  signedIn: "Conectado como {name}",
  synced: "Perfil, favoritos e as últimas 12 partidas são sincronizados entre aparelhos.",
  recent: "Jogados há pouco",
  refresh: "Atualizar",
  signOut: "Sair",
  deleteWarning:
    "Excluir o perfil, os favoritos e os jogos recentes sincronizados em todos os aparelhos? Não dá para desfazer. Verifique com sua chave de acesso para continuar. Remova a chave salva separadamente no seu gerenciador de senhas.",
  verifyDelete: "Verificar e excluir",
  cancel: "Cancelar",
  deleteAccount: "Excluir conta",
  loadFailed: "Não foi possível carregar sua conta. Você está jogando sem conta neste aparelho.",
  retry: "Tentar de novo",
  create:
    "Crie uma chave de acesso para copiar seu perfil e favoritos e sincronizar as últimas 12 partidas. Use a mesma chave em outro aparelho para entrar. Os dados sem conta ficam neste aparelho.",
  signIn: "Entrar com chave de acesso",
  createPasskey: "Criar chave de acesso",
  keep: "Não perca o acesso à sua chave. Não há recuperação por senha ou e-mail.",
  privacy: "Privacidade",
  unsupported: "Este navegador não tem chaves de acesso. Você ainda pode jogar sem conta.",
  wait: "Aguarde…",
  errors: {
    cancelled: "Cancelado. Seu perfil não mudou.",
    wait: "Espere um minuto e tente de novo.",
    cookies: "Permita cookies e entre com sua nova chave de acesso.",
    signOut: "Não foi possível sair. Reconecte e tente de novo.",
    verify: "Não foi possível verificar sua chave. Confira a conexão e tente de novo.",
    changed: "Seu perfil mudou em outro lugar. Atualize antes de editar.",
    sync: "Não foi possível sincronizar. Confira a conexão e tente de novo.",
  },
} satisfies Translation<typeof accountText>;
