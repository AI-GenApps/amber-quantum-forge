import type { Translation } from "../../i18n";
import type { appText } from "./app";

export default {
  opening: "Abrindo…",
  openingRoom: "Abrindo a sala",
  settingUp: "Preparando o multijogador…",
  loadingProfile: "Carregando o perfil…",
  main: "Principal",
  games: "Jogos",
  favourites: "Favoritos",
  score: "Placar",
  settings: "Ajustes",
  surprise: "Surpreenda a gente",
} satisfies Translation<typeof appText>;
