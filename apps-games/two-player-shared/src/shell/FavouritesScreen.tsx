import { Screen } from "@web-games/kit";
import { Mode } from "../online/Mode";
import { GameGrid } from "./GameTiles";
import { Icon } from "./icons";
import { useServices } from "./services";
import { useStore } from "./store";
import { goTab } from "./tabs";

export function FavouritesScreen() {
  const services = useServices();
  const { slugs } = useStore(services.favourites);
  const games = services.games.filter((game) => slugs.includes(game.slug));
  return (
    <Screen name="favourites" class="favourites">
      <h1 class="tab-title">Favourites</h1>
      <Mode />
      {games.length === 0 ? (
        <div class="favourites__empty" data-testid="favourites-empty">
          <Icon name="heart" />
          <h2>No favourites yet</h2>
          <p>Tap the heart on any game to keep it here.</p>
          <button
            type="button"
            class="duo-button duo-button--primary"
            onClick={() => goTab(services.router, "home")}
          >
            Browse games
          </button>
        </div>
      ) : (
        <GameGrid games={games} testId="favourites" />
      )}
    </Screen>
  );
}
