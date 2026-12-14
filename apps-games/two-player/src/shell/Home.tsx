import { Screen, Tabs } from "@web-games/kit";
import { useState } from "preact/hooks";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { ARCHETYPES, CATALOG, type CatalogFilter, filterCatalog, type GameEntry } from "../catalog";

const TABS = [{ id: "all", label: "All" }, ...ARCHETYPES.map(({ id, label }) => ({ id, label }))];

const isFilter = (id: string): id is CatalogFilter => TABS.some((tab) => tab.id === id);

export interface HomeProps {
  /** The games to list; the real catalog unless a test supplies its own. */
  games?: readonly GameEntry[];
}

export function Home({ games = CATALOG }: HomeProps) {
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const visible = filterCatalog(games, filter);
  return (
    <Screen name="home" class="home">
      <header class="home__header">
        <h1 class="home__title" data-testid="brand">
          {GAME_TITLE}
        </h1>
        <p class="home__tagline">{GAME_TAGLINE}</p>
      </header>
      <Tabs
        label="Game types"
        tabs={TABS}
        selected={filter}
        onChange={(id) => {
          if (isFilter(id)) setFilter(id);
        }}
      >
        {visible.length === 0 ? (
          <p class="home__empty" data-testid="catalog-empty" role="status">
            No games here yet. They arrive in batches.
          </p>
        ) : (
          <ul class="catalog" data-testid="catalog">
            {visible.map((game) => (
              <li class="catalog__item" key={game.id} data-game={game.slug}>
                <span class="catalog__name">{game.name}</span>
                <p class="catalog__blurb">{game.blurb}</p>
              </li>
            ))}
          </ul>
        )}
      </Tabs>
    </Screen>
  );
}
