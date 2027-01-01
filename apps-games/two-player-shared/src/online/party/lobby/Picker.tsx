import { type Choice, choice } from "@repo/duo-protocol/party";
import { memo } from "preact/compat";
import { useMemo, useState } from "preact/hooks";
import {
  ARCHETYPES,
  type CatalogFilter,
  filterCatalog,
  type GameEntry,
  kindText,
} from "../../../catalog";
import { byPopularity, deviceCountry } from "../../../catalog/popular";
import { fill } from "../../../i18n";
import { plural } from "../../../i18n/format";
import { GameSearch } from "../../../shell/GameSearch";
import { GameGrid } from "../../../shell/GameTiles";
import { useServices } from "../../../shell/services";
import { useStore } from "../../../shell/store";
import { lobbyText } from "./messages/lobby";

type Props = {
  games: readonly GameEntry[];
  count: number;
  host: boolean;
  choose: (game: Choice) => void;
  suggestion: Choice | null;
};
export const Picker = memo(function Picker({ games: all, count, host, choose, suggestion }: Props) {
  const { favourites } = useServices();
  const saved = useStore(favourites);
  const games = useMemo(() => byPopularity(all, deviceCountry()), [all]);
  const [stars, setStars] = useState(false);
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const list = filterCatalog(
    games.filter((g) => !stars || saved.slugs.includes(g.slug)),
    filter,
  );
  const suggested = games.find((g) => g.slug === suggestion);
  return (
    <section class="party-games room-picker" aria-label={lobbyText.picker}>
      <div class="room-heading">
        <h2>{host ? lobbyText.pickGame : lobbyText.suggestGame}</h2>
        <small aria-live="polite">
          {count > 1
            ? plural(lobbyText.gamesFor, list.length, { players: count })
            : plural(lobbyText.games, list.length)}
        </small>
        <GameSearch games={games} choose={(slug) => choose(choice.parse(slug))} />
      </div>
      {!host && (
        <div role="status">
          {suggested ? fill(lobbyText.suggested, { game: suggested.name }) : lobbyText.tapSuggest}
        </div>
      )}
      <div class="room-filters">
        <button
          type="button"
          aria-pressed={!stars && filter === "all"}
          onClick={() => {
            setStars(false);
            setFilter("all");
          }}
        >
          {lobbyText.all}
        </button>
        <button type="button" aria-pressed={stars} onClick={() => setStars(!stars)}>
          {lobbyText.favourites}
        </button>
        <select
          aria-label={lobbyText.types}
          value={filter}
          onChange={(e) =>
            setFilter(ARCHETYPES.find((a) => a.id === e.currentTarget.value)?.id ?? "all")
          }
        >
          <option value="all">{lobbyText.allTypes}</option>
          {ARCHETYPES.map((a) => (
            <option key={a.id} value={a.id}>
              {kindText[a.id]}
            </option>
          ))}
        </select>
      </div>
      {!list.length && (
        <div role="status">{stars ? lobbyText.noFavourites : lobbyText.noMatches}</div>
      )}
      <GameGrid games={list} testId="catalog" choose={(slug) => choose(choice.parse(slug))} />
    </section>
  );
});
