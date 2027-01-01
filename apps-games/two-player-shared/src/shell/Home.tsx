import { Screen, Tabs } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { GAME_TITLE } from "../brand";
import {
  ARCHETYPES,
  type ArchetypeId,
  type CatalogFilter,
  filterCatalog,
  type GameEntry,
  kindText,
} from "../catalog";
import { blurbText } from "../catalog/blurbs";
import { byPopularity, deviceCountry, popularGames, popularTitle } from "../catalog/popular";
import { fill } from "../i18n";
import { plural } from "../i18n/format";
import { compatible } from "../online/capabilities";
import { enabled } from "../online/flags";
import type { Lobby } from "../online/lobby";
import { Mode } from "../online/Mode";
import { GameSearch } from "./GameSearch";
import { GameGrid, Thumbnail } from "./GameTiles";
import { homeText } from "./messages/home";
import { seatText } from "./messages/seats";
import { dailyPick } from "./picks";
import { effectiveReducedMotion, useServices } from "./services";
import { useStore } from "./store";
import { goTab } from "./tabs";

const tabs = () => [
  { id: "all", label: homeText.all },
  ...ARCHETYPES.map(({ id }) => ({ id, label: kindText[id] })),
];

/** The swipeable rows, in the order shown. */
const ROWS: readonly ArchetypeId[] = ["RT", "AS", "GT", "RP", "CD", "OT"];
/** A row is a taster; "See all" shows the rest in the grid. */
export const ROW_LIMIT = 12;

const isFilter = (id: string): id is CatalogFilter =>
  id === "all" || ARCHETYPES.some((kind) => kind.id === id);

export interface HomeProps {
  /** The games to list; the real catalog unless a test supplies its own. */
  games?: readonly GameEntry[];
  room?: Lobby;
  leave?: () => void;
  children?: ComponentChildren;
}

function ScorePill() {
  const services = useServices();
  const tally = useStore(services.scoreboard);
  const player = (n: number, color: string) =>
    services.Appearance ? fill(homeText.player, { n }) : color;
  return (
    <button
      type="button"
      class="score-pill"
      data-testid="score-pill"
      aria-label={fill(homeText.score, {
        red: player(1, seatText.red),
        p1: tally.p1,
        blue: player(2, seatText.blue),
        p2: tally.p2,
      })}
      onClick={() => goTab(services.router, "score")}
    >
      <span class="score-pill__p1">
        {services.Appearance ? "P1" : seatText.red} <span data-testid="wins-p1">{tally.p1}</span>
      </span>
      <span class="score-pill__sep">:</span>
      <span class="score-pill__p2">
        <span data-testid="wins-p2">{tally.p2}</span> {services.Appearance ? "P2" : seatText.blue}
      </span>
    </button>
  );
}

function blurb(game: GameEntry): string | undefined {
  const blurbs: Readonly<Record<string, string>> = blurbText;
  return game.blurb ?? blurbs[game.slug];
}

function DailyPick({ game }: { game: GameEntry }) {
  const { router } = useServices();
  return (
    <section class="pick" data-testid="daily-pick" data-pick={game.slug} aria-label={homeText.pick}>
      <Thumbnail game={game} eager />
      <div class="pick__body">
        <p class="pick__kicker">{homeText.pick}</p>
        <h2 class="pick__name">{game.name}</h2>
        <p class="pick__blurb">{blurb(game)}</p>
        <button
          type="button"
          class="duo-button duo-button--primary pick__play"
          data-testid="daily-play"
          aria-label={fill(homeText.playGame, { game: game.name })}
          onClick={() => router.push("card", { slug: game.slug })}
        >
          {homeText.play}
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
  id: ArchetypeId | "popular";
  title: string;
  games: readonly GameEntry[];
  onSeeAll?(): void;
}) {
  const { router } = useServices();
  return (
    <section class="row" data-testid={`row-${id}`} aria-label={title}>
      <header class="row__header">
        <h2 class="row__title">{title}</h2>
        {onSeeAll && (
          <button
            type="button"
            class="row__all"
            data-testid={`see-all-${id}`}
            aria-label={fill(homeText.seeAllOf, { title })}
            onClick={onSeeAll}
          >
            {homeText.seeAll}
          </button>
        )}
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
  /** Counts "See all" taps, so each one scrolls to the grid after the filter has applied. */
  const [seeAll, setSeeAll] = useState(0);
  const header = useRef<HTMLElement>(null);
  const all = useRef<HTMLElement>(null);
  const [showAll, setShowAll] = useState(false);
  const [stars, setStars] = useState(false);
  const saved = useStore(services.favourites);
  const available = (g: GameEntry) => !room || compatible(g, room.room.friend ? 2 : 1, room.games);
  const [country] = useState(deviceCountry);
  const ordered = useMemo(
    () => byPopularity(games ?? services.games, country),
    [games, services, country],
  );
  const list = room
    ? ordered.filter((g) => (showAll || available(g)) && (!stars || saved.slugs.includes(g.slug)))
    : ordered;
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
  const visible = filterCatalog(list, filter);
  const popular = room ? [] : popularGames(list, country);
  const pick = room ? null : dailyPick(list, new Date());

  services.lobby.filter = filter;
  useEffect(() => services.updatePlace?.(), [filter, services]);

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
        <GameSearch
          games={room ? ordered.filter(available) : list}
          choose={room ? choose : undefined}
        />
      </header>
      <div class="home-actions">
        {!room && <ScorePill />}
        {room && leave ? <Mode room={room} leave={leave} /> : <Mode />}
      </div>
      {children}
      {room && (
        <div class="phone-tools">
          <strong>{plural(homeText.forTwo, visible.filter(available).length)}</strong>
          <button
            class="duo-button"
            type="button"
            aria-pressed={stars}
            onClick={() => setStars(!stars)}
          >
            {homeText.favourites}
          </button>
          <button
            type="button"
            class="duo-link"
            aria-pressed={showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? homeText.onlyPlayable : homeText.showAll}
          </button>
        </div>
      )}
      {!room && Showcase && <Showcase />}
      {pick ? <DailyPick game={pick} /> : null}
      {popular.length > 0 && <Row id="popular" title={popularTitle(country)} games={popular} />}
      {!room &&
        ROWS.map((id) => {
          const inRow = filterCatalog(list, id);
          return inRow.length === 0 ? null : (
            <Row
              key={id}
              id={id}
              title={homeText.rows[id]}
              games={inRow}
              onSeeAll={() => {
                setFilter(id);
                setSeeAll((count) => count + 1);
              }}
            />
          );
        })}
      <section class="all-games" ref={all} data-testid="all-games" aria-label={homeText.allGames}>
        <h2 class="row__title">
          {room ? (room.host ? homeText.choose : homeText.suggest) : homeText.allGames}
        </h2>
        <Tabs
          label={homeText.types}
          tabs={tabs()}
          selected={filter}
          onChange={(id) => {
            if (isFilter(id)) setFilter(id);
          }}
        >
          {visible.length === 0 ? (
            <p class="home__empty" data-testid="catalog-empty" role="status">
              {homeText.empty}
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
        // english: only in development builds.
        <section class="home__sandbox" aria-label="Developer sandbox">
          {/* english: as above. */}
          <h2 class="home__sandbox-title">Developer sandbox</h2>
          <GameGrid games={services.sandbox} testId="sandbox" hearts={false} />
        </section>
      ) : null}
    </Screen>
  );
}
