import type { Translation } from "../../i18n";
import type { appText } from "./app";

export default {
  opening: "Abriendo…",
  openingRoom: "Abriendo la sala",
  settingUp: "Preparando el multijugador…",
  loadingProfile: "Cargando el perfil…",
  main: "Principal",
  games: "Juegos",
  favourites: "Favoritos",
  score: "Puntos",
  settings: "Ajustes",
  surprise: "Sorpréndenos",
} satisfies Translation<typeof appText>;
