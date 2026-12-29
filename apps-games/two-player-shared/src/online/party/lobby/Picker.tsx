import { type Choice, choice } from "@repo/duo-protocol/party";
import { memo } from "preact/compat";
import { useState } from "preact/hooks";
import { ARCHETYPES, type CatalogFilter, filterCatalog, type GameEntry } from "../../../catalog";
import { GameGrid } from "../../../shell/GameTiles";
import { searchGames } from "../../../shell/Home";
import { useServices } from "../../../shell/services";
import { useStore } from "../../../shell/store";

type Props = {
  games: readonly GameEntry[];
  count: number;
  host: boolean;
  choose: (game: Choice) => void;
  suggestion: Choice | null;
};
export const Picker = memo(function Picker({ games, count, host, choose, suggestion }: Props) {
  const { favourites } = useServices();
  const saved = useStore(favourites);
  const [stars, setStars] = useState(false);
  const [query, search] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const list = searchGames(
    filterCatalog(
      games.filter((g) => !stars || saved.slugs.includes(g.slug)),
      filter,
    ),
    query,
  );
  const suggested = games.find((g) => g.slug === suggestion);
  return (
    <section class="party-games room-picker" aria-label="Game picker">
      <div class="room-heading">
        <h2>{host ? "Pick a game" : "Suggest a game"}</h2>
        <small aria-live="polite">
          {list.length === 1 ? "1 game" : list.length + " games"}
          {count > 1 ? " for " + count : ""}
        </small>
      </div>
      {!host && (
        <div role="status">
          {suggested ? "Suggested · " + suggested.name : "Tap a game to suggest it to the host."}
        </div>
      )}
      <input
        type="search"
        aria-label="Search games"
        placeholder="Search games"
        value={query}
        onInput={(e) => search(e.currentTarget.value)}
      />
      <div class="room-filters">
        <button
          type="button"
          aria-pressed={!stars && filter === "all"}
          onClick={() => {
            setStars(false);
            setFilter("all");
          }}
        >
          All
        </button>
        <button type="button" aria-pressed={stars} onClick={() => setStars(!stars)}>
          Favourites
        </button>
        <select
          aria-label="Game types"
          value={filter}
          onChange={(e) =>
            setFilter(ARCHETYPES.find((a) => a.id === e.currentTarget.value)?.id ?? "all")
          }
        >
          <option value="all">All types</option>
          {ARCHETYPES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      {!list.length && (
        <div role="status">
          {stars
            ? "No matching favourites. Tap a heart to save a game."
            : "No matching games. Try another filter."}
        </div>
      )}
      <GameGrid games={list} testId="catalog" choose={(slug) => choose(choice.parse(slug))} />
    </section>
  );
});
