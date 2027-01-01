import type { Translation } from "../../i18n";
import type { settingsText } from "./settings";

export default {
  title: "Ajustes",
  back: "Voltar",
  profile: "Perfil e chave de acesso",
  appearance: "Aparência",
  performance: "Desempenho",
  help: "Privacidade e ajuda",
  language: "Idioma",
  automatic: "Automático",
  automaticNow: "Automático · {language}",
  languageNote: "Automático usa os idiomas deste aparelho.",
  sound: "Som",
  haptics: "Vibração",
  motion: "Menos movimento",
  mode: "Modo de jogo",
  rate: "Quadros",
  rateCap: "Limite de quadros",
  fps: "{n} fps",
  rateNote: "30 fps economiza bateria. O jogo sempre calcula 60 passos por segundo.",
  privacy: "Privacidade do jogo",
  support: "Ajuda e suporte",
  online:
    "As partidas em um celular funcionam sem conexão. Os recursos on-line precisam de internet.",
  offline: "Tudo fica neste aparelho. O app não acessa a rede.",
} satisfies Translation<typeof settingsText>;
