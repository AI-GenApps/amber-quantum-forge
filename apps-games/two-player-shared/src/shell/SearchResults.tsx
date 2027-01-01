import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { GameEntry } from "../catalog";
import { fill } from "../i18n";
import { plural } from "../i18n/format";
import { Thumbnail } from "./GameTiles";
import { Icon } from "./icons";
import { resultsText } from "./messages/results";
import { dailyPick } from "./picks";
import { gameType, highlight, recentGames, saveRecent, searchGames } from "./search";
import { useServices } from "./services";
import { useStore } from "./store";

function marked(text: string, query: string) {
  const match = highlight(text, query);
  if (!match) return text;
  const [start, end] = match;
  return (
    <>
      {text.slice(0, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

export function SearchResults({
  games,
  query,
  select,
  clear,
}: {
  games: readonly GameEntry[];
  query: string;
  select: (slug: string) => void;
  clear: () => void;
}) {
  const [recent, setRecent] = useState(recentGames);
  const saved = useStore(useServices().favourites);
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [query]);
  const find = (slug: string) => games.find((g) => g.slug === slug);
  const previous = recent.map(find).filter((g) => !!g);
  const typing = query.length > 0;
  const matches = typing ? searchGames(games, query) : [];
  const suggestions = [
    ...new Set([dailyPick(games, new Date()), ...saved.slugs.map(find), ...games]),
  ]
    .filter((g): g is GameEntry => !!g && (typing || !previous.includes(g)))
    .slice(0, 5);
  function rows(entries: readonly GameEntry[], removable = false) {
    return entries.map((game) => {
      const type = gameType(game);
      const key = matches.length ? query : "";
      return (
        <div class="search-row" key={game.slug}>
          <button
            type="button"
            class="search-game"
            aria-label={game.name + " · " + type}
            onClick={() => {
              saveRecent([game.slug, ...recent]);
              select(game.slug);
            }}
          >
            <Thumbnail game={game} />
            <span>
              <strong>{marked(game.name, key)}</strong>
              <small>{marked(type, key)}</small>
            </span>
          </button>
          {removable && (
            <button
              type="button"
              aria-label={fill(resultsText.remove, { game: game.name })}
              onClick={() => setRecent(saveRecent(recent.filter((slug) => slug !== game.slug)))}
            >
              <Icon name="close" />
            </button>
          )}
        </div>
      );
    });
  }
  return (
    <div class="search-list" ref={list}>
      <div role="status" aria-live="polite">
        {typing &&
          (matches.length
            ? plural(resultsText.count, matches.length)
            : fill(resultsText.none, { query }))}
      </div>
      {typing && !matches.length && (
        <button type="button" class="search-link" onClick={clear}>
          {resultsText.clear}
        </button>
      )}
      {rows(matches)}
      {!typing && previous.length > 0 && (
        <>
          <div class="search-heading">
            <h2>{resultsText.recent}</h2>
            <button class="search-link" type="button" onClick={() => setRecent(saveRecent([]))}>
              {resultsText.clearAll}
            </button>
          </div>
          {rows(previous, true)}
        </>
      )}
      {!matches.length && suggestions.length > 0 && (
        <>
          <h2>{resultsText.suggested}</h2>
          {rows(suggestions)}
        </>
      )}
    </div>
  );
}
