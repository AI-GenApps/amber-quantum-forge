import { Screen, Tabs } from "@web-games/kit";
import { useState } from "preact/hooks";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { ARCHETYPES, type CatalogFilter, filterCatalog, type GameEntry } from "../catalog";
import { Scoreboard } from "./Scoreboard";
import { useServices } from "./services";
import { useStore } from "./store";
import { thumbnailFor } from "./thumbnails";

const TABS = [{ id: "all", label: "All" }, ...ARCHETYPES.map(({ id, label }) => ({ id, label }))];

const isFilter = (id: string): id is CatalogFilter => TABS.some((tab) => tab.id === id);

export interface HomeProps {
  /** The games to list; the real catalog unless a test supplies its own. */
  games?: readonly GameEntry[];
}

/** Lower case with spaces and punctuation dropped, so "tictac" finds "Tic Tac Toe". */
const searchKey = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");

export const searchGames = (games: readonly GameEntry[], query: string): readonly GameEntry[] => {
  const key = searchKey(query);
  return key === "" ? games : games.filter((game) => searchKey(game.name).includes(key));
};

function Thumbnail({ game }: { game: GameEntry }) {
  const source = thumbnailFor(game.slug);
  return source ? (
    <img
      class="catalog__thumb"
      src={source}
      alt=""
      width="192"
      height="192"
      loading="lazy"
      decoding="async"
    />
  ) : (
    <span class={`catalog__thumb catalog__thumb--${game.archetype}`} aria-hidden="true">
      {game.name
        .split(/[^A-Za-z0-9]+/)
        .slice(0, 2)
        .map((word) => word.charAt(0))
        .join("")}
    </span>
  );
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
            <Thumbnail game={game} />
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
  const [query, setQuery] = useState("");
  const tally = useStore(services.scoreboard);
  const list = games ?? services.games;
  const visible = searchGames(filterCatalog(list, filter), query);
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
      <input
        type="search"
        class="home__search"
        data-testid="catalog-search"
        aria-label="Search games by name"
        placeholder="Search games"
        autocomplete="off"
        enterkeyhint="search"
        value={query}
        onInput={(event) => setQuery(event.currentTarget.value)}
      />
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
            {query.trim() === ""
              ? "No games here yet. They arrive in batches."
              : `No games match "${query.trim()}".`}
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
