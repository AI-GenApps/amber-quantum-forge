import type { Translation } from "../../i18n";
import type { homeText } from "./home";

export default {
  all: "Todos",
  rows: {
    RT: "Reflexos rápidos",
    AS: "Mire e lance",
    GT: "Jogos de tabuleiro",
    RP: "Diversão com física",
    CD: "Cartas e dados",
    OT: "Para pensar",
  },
  score: "Placar: {red} {p1}, {blue} {p2}",
  player: "Jogador {n}",
  pick: "O jogo de hoje",
  play: "Jogar",
  playGame: "Jogar {game}",
  seeAll: "Ver tudo",
  seeAllOf: "Ver tudo: {title}",
  popular: "Jogos populares",
  popularIn: "Populares {place}",
  places:
    "em; no: BR CA MX PE EC CL PY UY JP PK NP LK VN EG KE GB; na: AR CO VE BO IE ES IT FR DE AT CH PL RU UA TR IN ID MY TH KR CN SA NG ZA AU NZ; nos: US AE; nas: PH",
  forTwo: { one: "{count} jogo para 2", other: "{count} jogos para 2" },
  favourites: "Favoritos",
  onlyPlayable: "Só disponíveis",
  showAll: "Mostrar todos",
  allGames: "Todos os jogos",
  choose: "Escolha um jogo",
  suggest: "Sugira um jogo",
  types: "Tipos de jogo",
  empty: "Ainda não há jogos aqui. Eles chegam em breve.",
  favourite: "Favorito: {game}",
  onePhone: "Só em um celular",
} satisfies Translation<typeof homeText>;
