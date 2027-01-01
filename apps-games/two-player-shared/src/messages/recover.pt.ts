import type { Translation } from "../i18n";
import type { recoverText } from "./recover";

export default {
  failed: "Não foi possível carregar a tela. Tente de novo para recarregar.",
  offline: "Você está sem internet. Reconecte e tente de novo.",
  interrupts: "Recarregar pode interromper a partida.",
  retry: "Tentar de novo",
  keep: "Continuar jogando",
} satisfies Translation<typeof recoverText>;
