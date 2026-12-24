import { Screen } from "@web-games/kit";
import {
  BOT_LEVEL_NAMES,
  BOT_LEVELS,
  type BotLevel,
  type MatchMode,
} from "@web-games/two-player-core";
import { useState } from "preact/hooks";
import { ARCHETYPES, findGame } from "../catalog";
import { newMatchSeed } from "../loop";
import { FavouriteButton } from "./GameTiles";
import { useServices } from "./services";

export interface PreGameProps {
  slug: string;
  /** Seed for the match; a new one each time unless a test fixes it. */
  seed?: number;
}

/** The card shown before a match: the rules, who plays (a friend or the bot), and the bot's level. */
export function PreGame({ slug, seed }: PreGameProps) {
  const services = useServices();
  const entry = findGame(services.games, slug) ?? findGame(services.sandbox, slug);
  const [mode, setMode] = useState<MatchMode>("friend");
  const [level, setLevel] = useState<BotLevel>(2);

  if (!entry) {
    return (
      <Screen name="pregame" class="pregame">
        <p role="alert" data-testid="pregame-missing">
          This game is not in the catalog.
        </p>
        <button type="button" class="duo-button" onClick={() => services.router.pop()}>
          Back
        </button>
      </Screen>
    );
  }
  const archetype = ARCHETYPES.find((a) => a.id === entry.archetype)?.label ?? entry.archetype;
  const touchPoints = typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints;
  const needsMore = touchPoints > 0 && touchPoints < entry.minTouchPoints;

  const start = (): void =>
    services.router.push("play", {
      slug: entry.slug,
      mode,
      level: mode === "bot" ? level : null,
      seed: seed ?? newMatchSeed(),
    });

  return (
    <Screen name="pregame" class="pregame">
      <div class="pregame__top">
        <button
          type="button"
          class="duo-button duo-button--quiet pregame__back"
          data-testid="pregame-back"
          onClick={() => services.router.pop()}
        >
          Back
        </button>
        {findGame(services.games, slug) ? (
          <FavouriteButton game={entry} class="heart--card" testId="pregame-favourite" />
        ) : null}
      </div>
      <header class="pregame__header">
        <p class="pregame__kind">{archetype}</p>
        <h1 class="pregame__title" data-testid="pregame-title">
          {entry.name}
        </h1>
      </header>
      <section class="pregame__rules" aria-label="Rules">
        <h2 class="pregame__heading">How to play</h2>
        {entry.steps ? (
          <ol class="pregame__steps" data-testid="pregame-rules">
            {entry.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : (
          <p data-testid="pregame-rules">{entry.rules}</p>
        )}
        {entry.minTouchPoints > 1 ? (
          <p class="pregame__note">Uses {entry.minTouchPoints} fingers at once.</p>
        ) : null}
        {needsMore ? (
          <p class="pregame__note pregame__note--warn" role="status">
            This device reports {touchPoints} touch point{touchPoints === 1 ? "" : "s"}; the game
            may feel limited.
          </p>
        ) : null}
      </section>
      <section aria-label="Opponent">
        <h2 class="pregame__heading">Play</h2>
        <fieldset class="segmented">
          <legend class="sr-only">Opponent</legend>
          <button
            type="button"
            class="segmented__option"
            data-testid="mode-friend"
            aria-pressed={mode === "friend"}
            onClick={() => setMode("friend")}
          >
            vs Friend
          </button>
          <button
            type="button"
            class="segmented__option"
            data-testid="mode-bot"
            aria-pressed={mode === "bot"}
            disabled={!entry.hasBot}
            onClick={() => setMode("bot")}
          >
            vs Bot
          </button>
        </fieldset>
        {entry.hasBot ? null : <p class="pregame__note">This game has no bot yet.</p>}
        {mode === "bot" ? (
          <fieldset class="segmented" data-testid="levels">
            <legend class="sr-only">Bot level</legend>
            {BOT_LEVELS.map((value) => (
              <button
                key={value}
                type="button"
                class="segmented__option"
                data-testid={`level-${value}`}
                aria-pressed={level === value}
                onClick={() => setLevel(value)}
              >
                {BOT_LEVEL_NAMES[value]}
              </button>
            ))}
          </fieldset>
        ) : null}
      </section>
      <button
        type="button"
        class="duo-button duo-button--primary"
        data-testid="start"
        onClick={start}
      >
        Start
      </button>
    </Screen>
  );
}
