import { Screen, Tabs } from "@web-games/kit";
import { useState } from "preact/hooks";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { ARCHETYPES, type CatalogFilter, filterCatalog, type GameEntry } from "../catalog";
import { Scoreboard } from "./Scoreboard";
import { useServices } from "./services";
import { useStore } from "./store";

const TABS = [{ id: "all", label: "All" }, ...ARCHETYPES.map(({ id, label }) => ({ id, label }))];

const isFilter = (id: string): id is CatalogFilter => TABS.some((tab) => tab.id === id);

export interface HomeProps {
  /** The games to list; the real catalog unless a test supplies its own. */
  games?: readonly GameEntry[];
}

function GameList({ games, testId }: { games: readonly GameEntry[]; testId: string }) {
  const { router } = useServices();
  return (
    <ul class="catalog" data-testid={testId}>
      {games.map((game) => (
        <li key={game.id} class="catalog__item" data-game={game.slug}>
          <button
            type="button"
            class="catalog__open"
            onClick={() => router.push("card", { slug: game.slug })}
          >
            <span class="catalog__name">{game.name}</span>
            <span class="catalog__blurb">{game.blurb}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Home({ games }: HomeProps) {
  const services = useServices();
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const tally = useStore(services.scoreboard);
  const list = games ?? services.games;
  const visible = filterCatalog(list, filter);
  return (
    <Screen name="home" class="home">
      <header class="home__header">
        <h1 class="home__title" data-testid="brand">
          {GAME_TITLE}
        </h1>
        <p class="home__tagline">{GAME_TAGLINE}</p>
        <button
          type="button"
          class="duo-button duo-button--quiet home__settings"
          data-testid="open-settings"
          onClick={() => services.router.push("settings")}
        >
          Settings
        </button>
      </header>
      <Scoreboard tally={tally} onReset={() => void services.scoreboard.reset()} />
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
          <GameList games={visible} testId="catalog" />
        )}
      </Tabs>
      {services.sandbox.length > 0 ? (
        <section class="home__sandbox" aria-label="Developer sandbox">
          <h2 class="home__sandbox-title">Developer sandbox</h2>
          <GameList games={services.sandbox} testId="sandbox" />
        </section>
      ) : null}
    </Screen>
  );
}
