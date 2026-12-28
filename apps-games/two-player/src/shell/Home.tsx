import { Screen, Tabs } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { GAME_TITLE } from "../brand";
import {
  ARCHETYPES,
  type ArchetypeId,
  type CatalogFilter,
  filterCatalog,
  type GameEntry,
} from "../catalog";
import { compatible } from "../online/capabilities";
import { enabled } from "../online/flags";
import type { Lobby } from "../online/lobby";
import { Mode } from "../online/Mode";
import { GameGrid, Thumbnail } from "./GameTiles";
import { dailyPick } from "./picks";
import { effectiveReducedMotion, useServices } from "./services";
import { useStore } from "./store";
import { goTab } from "./tabs";

const TABS = [{ id: "all", label: "All" }, ...ARCHETYPES.map(({ id, label }) => ({ id, label }))];

/** The swipeable rows, in the order shown. */
const ROWS: readonly { id: ArchetypeId; title: string }[] = [
  { id: "RT", title: "Quick reflexes" },
  { id: "AS", title: "Aim and flick" },
  { id: "GT", title: "Board and grid" },
  { id: "RP", title: "Physics fun" },
  { id: "CD", title: "Cards and dice" },
  { id: "OT", title: "Brain teasers" },
];
/** A row is a taster; "See all" shows the rest in the grid. */
export const ROW_LIMIT = 12;

const isFilter = (id: string): id is CatalogFilter => TABS.some((tab) => tab.id === id);

export interface HomeProps {
  /** The games to list; the real catalog unless a test supplies its own. */
  games?: readonly GameEntry[];
  room?: Lobby;
  leave?: () => void;
  children?: ComponentChildren;
}

/** Lower case with spaces and punctuation dropped, so "tictac" finds "Tic Tac Toe". */
const searchKey = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");

export const searchGames = (games: readonly GameEntry[], query: string): readonly GameEntry[] => {
  const key = searchKey(query);
  return key === "" ? games : games.filter((game) => searchKey(game.name).includes(key));
};

function ScorePill() {
  const services = useServices();
  const tally = useStore(services.scoreboard);
  return (
    <button
      type="button"
      class="score-pill"
      data-testid="score-pill"
      aria-label={`Score: ${services.Appearance ? "Player 1" : "Red"} ${tally.p1}, ${services.Appearance ? "Player 2" : "Blue"} ${tally.p2}`}
      onClick={() => goTab(services.router, "score")}
    >
      <span class="score-pill__p1">
        {services.Appearance ? "P1" : "Red"} <span data-testid="wins-p1">{tally.p1}</span>
      </span>
      <span class="score-pill__sep">:</span>
      <span class="score-pill__p2">
        <span data-testid="wins-p2">{tally.p2}</span> {services.Appearance ? "P2" : "Blue"}
      </span>
    </button>
  );
}

function DailyPick({ game }: { game: GameEntry }) {
  const { router } = useServices();
  return (
    <section class="pick" data-testid="daily-pick" data-pick={game.slug} aria-label="Today's pick">
      <Thumbnail game={game} eager />
      <div class="pick__body">
        <p class="pick__kicker">Today's pick</p>
        <h2 class="pick__name">{game.name}</h2>
        <p class="pick__blurb">{game.blurb}</p>
        <button
          type="button"
          class="duo-button duo-button--primary pick__play"
          data-testid="daily-play"
          aria-label={`Play ${game.name}`}
          onClick={() => router.push("card", { slug: game.slug })}
        >
          Play
        </button>
      </div>
    </section>
  );
}

function Row({
  id,
  title,
  games,
  onSeeAll,
}: {
  id: ArchetypeId;
  title: string;
  games: readonly GameEntry[];
  onSeeAll(): void;
}) {
  const { router } = useServices();
  return (
    <section class="row" data-testid={`row-${id}`} aria-label={title}>
      <header class="row__header">
        <h2 class="row__title">{title}</h2>
        <button
          type="button"
          class="row__all"
          data-testid={`see-all-${id}`}
          aria-label={`See all: ${title}`}
          onClick={onSeeAll}
        >
          See all
        </button>
      </header>
      <ul class="row__list">
        {games.slice(0, ROW_LIMIT).map((game) => (
          <li key={game.id}>
            <button
              type="button"
              class="row__tile"
              data-row-game={game.slug}
              onClick={() => router.push("card", { slug: game.slug })}
            >
              <Thumbnail game={game} />
              <span class="row__name">{game.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Home({ games, room, leave, children }: HomeProps) {
  const services = useServices();
  const Showcase = services.Showcase;
  const [filter, setFilter] = useState<CatalogFilter>(services.lobby.filter);
  const [query, setQuery] = useState(services.lobby.query);
  /** Counts "See all" taps, so each one scrolls to the grid after the filter has applied. */
  const [seeAll, setSeeAll] = useState(0);
  const header = useRef<HTMLElement>(null);
  const all = useRef<HTMLElement>(null);
  const [showAll, setShowAll] = useState(false);
  const [stars, setStars] = useState(false);
  const saved = useStore(services.favourites);
  const available = (g: GameEntry) => !room || compatible(g, room.room.friend ? 2 : 1, room.games);
  const list = room
    ? services.games.filter(
        (g) => (showAll || available(g)) && (!stars || saved.slugs.includes(g.slug)),
      )
    : (games ?? services.games);
  const choose = (slug: string) => {
    if (!room || !enabled(slug)) return;
    if (room.host) room.select(slug);
    else if (room.room.suggested !== slug) {
      room.room.suggested = slug;
      room.metrics?.suggest(slug);
      room.peer.send({ type: "suggest", game: slug, generation: room.generation });
      room.change();
    }
  };
  const visible = searchGames(filterCatalog(list, filter), query);
  const pick = room ? null : dailyPick(list, new Date());

  services.lobby.filter = filter;
  services.lobby.query = query;
  useEffect(() => services.updatePlace?.(), [filter, query, services]);

  useLayoutEffect(() => {
    const screen = header.current?.closest<HTMLElement>(".wg-screen");
    if (!screen) return undefined;
    screen.scrollTop = services.lobby.scrollTop;
    const remember = (): void => {
      services.lobby.scrollTop = screen.scrollTop;
      services.updatePlace?.();
    };
    screen.addEventListener("scroll", remember, { passive: true });
    return () => screen.removeEventListener("scroll", remember);
  }, [services]);

  useEffect(() => {
    if (seeAll === 0) return;
    const reduced = effectiveReducedMotion(services, services.settings.get());
    const chips = all.current?.querySelector<HTMLElement>(".wg-tabs__list");
    const chip = chips?.querySelector<HTMLElement>("[aria-selected='true']");
    if (chips && chip) chips.scrollLeft = chip.offsetLeft - chips.offsetLeft - 16;
    all.current?.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [seeAll, services]);

  return (
    <Screen name="home" class="home">
      <header class="home__header" ref={header}>
        <h1 class="home__title" data-testid="brand">
          {GAME_TITLE}
        </h1>
        {!room && <ScorePill />}
        {room && leave ? <Mode room={room} leave={leave} /> : <Mode />}
      </header>
      {children}
      {room && (
        <div class="phone-tools">
          <strong>{visible.filter(available).length} games for 2</strong>
          <button
            class="duo-button"
            type="button"
            aria-pressed={stars}
            onClick={() => setStars(!stars)}
          >
            Favourites
          </button>
          <button
            type="button"
            class="duo-link"
            aria-pressed={showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? "Only playable" : "Show all games"}
          </button>
        </div>
      )}
      {!room && Showcase && <Showcase />}
      {pick ? <DailyPick game={pick} /> : null}
      {!room &&
        ROWS.map(({ id, title }) => {
          const inRow = filterCatalog(list, id);
          return inRow.length === 0 ? null : (
            <Row
              key={id}
              id={id}
              title={title}
              games={inRow}
              onSeeAll={() => {
                setFilter(id);
                setQuery("");
                setSeeAll((count) => count + 1);
              }}
            />
          );
        })}
      <section class="all-games" ref={all} data-testid="all-games" aria-label="All games">
        <h2 class="row__title">
          {room ? (room.host ? "Choose a game" : "Suggest a game") : "All games"}
        </h2>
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
            <GameGrid
              games={visible}
              testId="catalog"
              choose={room ? choose : undefined}
              available={available}
            />
          )}
        </Tabs>
      </section>
      {!room && services.sandbox.length > 0 ? (
        <section class="home__sandbox" aria-label="Developer sandbox">
          <h2 class="home__sandbox-title">Developer sandbox</h2>
          <GameGrid games={services.sandbox} testId="sandbox" hearts={false} />
        </section>
      ) : null}
    </Screen>
  );
}
