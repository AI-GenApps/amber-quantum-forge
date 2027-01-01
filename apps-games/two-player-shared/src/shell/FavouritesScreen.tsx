import { Screen } from "@web-games/kit";
import { Mode } from "../online/Mode";
import { GameGrid } from "./GameTiles";
import { Icon } from "./icons";
import { favouritesText } from "./messages/favourites";
import { useServices } from "./services";
import { useStore } from "./store";
import { goTab } from "./tabs";

export function FavouritesScreen() {
  const services = useServices();
  const { slugs } = useStore(services.favourites);
  const games = services.games.filter((game) => slugs.includes(game.slug));
  return (
    <Screen name="favourites" class="favourites">
      <h1 class="tab-title">{favouritesText.title}</h1>
      <Mode />
      {games.length === 0 ? (
        <div class="favourites__empty" data-testid="favourites-empty">
          <Icon name="heart" />
          <h2>{favouritesText.empty}</h2>
          <p>{favouritesText.hint}</p>
          <button
            type="button"
            class="duo-button duo-button--primary"
            onClick={() => goTab(services.router, "home")}
          >
            {favouritesText.browse}
          </button>
        </div>
      ) : (
        <GameGrid games={games} testId="favourites" />
      )}
    </Screen>
  );
}
