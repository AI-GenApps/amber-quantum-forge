import { minPlayers } from "@repo/duo-protocol/games";
import type { GameEntry } from "../catalog";
import { fill } from "../i18n";
import { toggleFavourite } from "./favourites";
import { Icon } from "./icons";
import { homeText } from "./messages/home";
import { useServices } from "./services";
import { useStore } from "./store";
import { thumbnailFor } from "./thumbnails";

export function Thumbnail({ game, eager = false }: { game: GameEntry; eager?: boolean }) {
  const source = useServices().cover?.(game.slug) ?? thumbnailFor(game.slug);
  return source ? (
    <img
      class="catalog__thumb"
      src={source}
      alt=""
      width="192"
      height="192"
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  ) : (
    <span class={`catalog__thumb catalog__thumb--${game.archetype}`} aria-hidden="true">
      {game.name
        .split(/[^\p{L}\p{N}]+/u)
        .slice(0, 2)
        .map((word) => word.charAt(0))
        .join("")}
    </span>
  );
}

export function FavouriteButton({
  game,
  class: className,
  testId,
}: {
  game: GameEntry;
  class: string;
  testId: string;
}) {
  const services = useServices();
  const on = useStore(services.favourites).slugs.includes(game.slug);
  return (
    <button
      type="button"
      class={`heart ${className}`}
      data-testid={testId}
      aria-pressed={on}
      aria-label={fill(homeText.favourite, { game: game.name })}
      onClick={() =>
        void services.favourites.update((current) => toggleFavourite(current, game.slug))
      }
    >
      <Icon name="heart" />
    </button>
  );
}

export interface GameGridProps {
  games: readonly GameEntry[];
  testId: string;
  /** Whether each tile has its heart. */
  hearts?: boolean;
  available?: (entry: GameEntry) => boolean;
  choose?: ((slug: string) => void) | undefined;
}

export function GameGrid({ games, testId, choose, available, hearts = true }: GameGridProps) {
  const { router } = useServices();
  return (
    <ul class="catalog" data-testid={testId}>
      {games.map((game) => (
        <li key={game.id} class="catalog__item" data-game={game.slug}>
          <button
            type="button"
            class="catalog__open"
            disabled={available && !available(game)}
            onClick={() => (choose ? choose(game.slug) : router.push("card", { slug: game.slug }))}
          >
            <Thumbnail game={game} />
            <span class="catalog__name">
              {game.name}
              {game.roomOnly && (
                <small>
                  {" "}
                  · {minPlayers(game.slug)}–{game.maxPlayers}
                </small>
              )}
              {available && !available(game) && <small> · {homeText.onePhone}</small>}
            </span>
          </button>
          {hearts ? (
            <FavouriteButton game={game} class="heart--tile" testId={`fav-${game.slug}`} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
