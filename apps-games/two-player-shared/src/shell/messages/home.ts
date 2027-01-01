import { messages } from "../../i18n";

/** The Games tab and the game tiles. */
export const homeText = messages("shell/messages/home", {
  all: "All",
  rows: {
    RT: "Quick reflexes",
    AS: "Aim and flick",
    GT: "Board and grid",
    RP: "Physics fun",
    CD: "Cards and dice",
    OT: "Brain teasers",
  },
  score: "Score: {red} {p1}, {blue} {p2}",
  player: "Player {n}",
  pick: "Today's pick",
  play: "Play",
  playGame: "Play {game}",
  seeAll: "See all",
  seeAllOf: "See all: {title}",
  popular: "Popular games",
  popularIn: "Popular {place}",
  /**
   * The words before a country name. The first is the usual one; each of the others is followed by
   * the countries that need it: "in; in the: US GB".
   */
  places: "in; in the: US GB PH AE",
  forTwo: { one: "{count} game for 2", other: "{count} games for 2" },
  favourites: "Favourites",
  onlyPlayable: "Only playable",
  showAll: "Show all games",
  allGames: "All games",
  choose: "Choose a game",
  suggest: "Suggest a game",
  types: "Game types",
  empty: "No games here yet. They arrive in batches.",
  favourite: "Favourite {game}",
  onePhone: "One phone only",
});
