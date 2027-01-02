import { isTable } from "@repo/duo-protocol/games";
import { Screen } from "@web-games/kit";
import { BOT_LEVELS, type BotLevel, type MatchMode } from "@web-games/two-player-core";
import { useState } from "preact/hooks";
import { findGame, kindText } from "../catalog";
import { instructions } from "../catalog/loadInstructions";
import { defaultRules } from "../games/127-truco/rules";
import { fill } from "../i18n";
import { plural } from "../i18n/format";
import { newMatchSeed } from "../loop";
import { enabled } from "../online/flags";
import { FavouriteButton } from "./GameTiles";
import { pregameText } from "./messages/pregame";
import { useServices } from "./services";

export interface PreGameProps {
  slug: string;
  how?: boolean;
  /** Seed for the match; a new one each time unless a test fixes it. */
  seed?: number;
}

/** The card shown before a match: the rules, who plays (a friend or the bot), and the bot's level. */
export function PreGame({ slug, seed, how }: PreGameProps) {
  const services = useServices();
  const entry = findGame(services.games, slug) ?? findGame(services.sandbox, slug);
  const [mode, setMode] = useState<MatchMode>("friend");
  const [level, setLevel] = useState<BotLevel>(2);

  const [rules, setRules] = useState(defaultRules);

  const poker = slug === "poker";
  const truco = slug === "truco";
  const [seats, setSeats] = useState(4);
  const [tournament, setTournament] = useState(false);
  const count = mode === "bot" && seats === 2 ? 4 : seats;
  if (!entry) {
    return (
      <Screen name="pregame" class="pregame">
        <p role="alert" data-testid="pregame-missing">
          {pregameText.missing}
        </p>
        <button type="button" class="duo-button" onClick={() => services.router.pop()}>
          {pregameText.back}
        </button>
      </Screen>
    );
  }
  const steps = instructions(entry);
  const archetype = kindText[entry.archetype];
  const touchPoints = typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints;
  const needsMore = touchPoints > 0 && touchPoints < entry.minTouchPoints;

  const start = (): void =>
    services.router.push("play", {
      slug: entry.slug,
      mode,
      level: mode === "bot" ? level : null,
      ...(poker ? { options: { seats: count, difficulty: level, tournament } } : {}),
      ...(truco ? { options: { rules } } : {}),
      seed: seed ?? newMatchSeed(),
    });

  return (
    <Screen name="pregame" class={poker ? "pregame poker-setup" : "pregame"}>
      <div class="pregame__top">
        <button
          type="button"
          class="duo-button duo-button--quiet pregame__back"
          data-testid="pregame-back"
          onClick={() => services.router.pop()}
        >
          {pregameText.back}
        </button>
        {findGame(services.games, slug) ? (
          <FavouriteButton game={entry} class="heart--card" testId="pregame-favourite" />
        ) : null}
      </div>
      <header class="pregame__header">
        {poker && (
          <div aria-hidden="true" class="poker-fan">
            <i>K♠</i>
            <i>A♥</i>
            <i>A♠</i>
          </div>
        )}
        <p class="pregame__kind">{archetype}</p>
        <h1 class="pregame__title" data-testid="pregame-title">
          {entry.name}
        </h1>
      </header>
      <section class="pregame__rules" aria-label={pregameText.rules}>
        <h2 class="pregame__heading">
          {how ? (
            pregameText.howTo
          ) : (
            <button
              type="button"
              class="duo-link"
              onClick={() => services.router.push("card", { slug, how: true })}
            >
              {pregameText.howTo}
            </button>
          )}
        </h2>
        {steps && steps.length > 1 ? (
          <ol class="pregame__steps" data-testid="pregame-rules">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : (
          <p data-testid="pregame-rules">{steps?.[0]}</p>
        )}
        {entry.minTouchPoints > 1 ? (
          <p class="pregame__note">{plural(pregameText.fingers, entry.minTouchPoints)}</p>
        ) : null}
        {needsMore ? (
          <p class="pregame__note pregame__note--warn" role="status">
            {plural(pregameText.fewTouches, touchPoints)}
          </p>
        ) : null}
      </section>
      {how ? (
        <button class="duo-button" type="button" onClick={() => services.router.pop()}>
          {pregameText.gotIt}
        </button>
      ) : entry.roomOnly ? (
        <button
          type="button"
          class="duo-button duo-button--primary"
          onClick={() => services.router.push("party", { game: entry.slug })}
        >
          {fill(pregameText.createRoom, { n: entry.maxPlayers })}
        </button>
      ) : (
        <>
          <section aria-label={pregameText.opponent}>
            <h2 class="pregame__heading">{pregameText.play}</h2>
            <fieldset class="segmented">
              <legend class="sr-only">{pregameText.opponent}</legend>
              <button
                type="button"
                class="segmented__option"
                data-testid="mode-friend"
                aria-pressed={mode === "friend"}
                onClick={() => setMode("friend")}
              >
                {poker ? pregameText.twoPlayers : pregameText.friend}
              </button>
              <button
                type="button"
                class="segmented__option"
                data-testid="mode-bot"
                aria-pressed={mode === "bot"}
                disabled={!entry.hasBot}
                onClick={() => setMode("bot")}
              >
                {poker ? pregameText.solo : pregameText.bot}
              </button>
            </fieldset>
            {entry.hasBot ? null : <p class="pregame__note">{pregameText.noBot}</p>}
            {truco && (
              <fieldset class="segmented" data-testid="truco-rules">
                <legend>{pregameText.ruleSet}</legend>
                {(["ar", "br"] as const).map((value) => (
                  <button
                    type="button"
                    class="segmented__option"
                    key={value}
                    data-testid={`rules-${value}`}
                    aria-pressed={rules === value}
                    onClick={() => setRules(value)}
                  >
                    {value === "ar" ? pregameText.argentine : pregameText.brazilian}
                  </button>
                ))}
              </fieldset>
            )}
            {poker && (
              <>
                <fieldset class="segmented">
                  <legend>{pregameText.tableSize}</legend>
                  {(mode === "bot" ? [4, 5] : [2, 4, 5]).map((n) => (
                    <button
                      type="button"
                      class="segmented__option"
                      key={n}
                      aria-pressed={count === n}
                      onClick={() => setSeats(n)}
                    >
                      {plural(pregameText.seats, n)}
                    </button>
                  ))}
                </fieldset>
                <fieldset class="segmented">
                  <legend>{pregameText.match}</legend>
                  {[false, true].map((value) => (
                    <button
                      type="button"
                      class="segmented__option"
                      key={String(value)}
                      aria-pressed={tournament === value}
                      onClick={() => setTournament(value)}
                    >
                      {value ? pregameText.elimination : pregameText.hands}
                    </button>
                  ))}
                </fieldset>
                {count > 2 && (
                  <p class="pregame__note">
                    {plural(pregameText.computers, count - (mode === "bot" ? 1 : 2))}
                  </p>
                )}
              </>
            )}
            {mode === "bot" || (poker && count > 2) ? (
              <fieldset class="segmented" data-testid="levels">
                <legend class="sr-only">{pregameText.botLevel}</legend>
                {BOT_LEVELS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    class="segmented__option"
                    data-testid={`level-${value}`}
                    aria-pressed={level === value}
                    onClick={() => setLevel(value)}
                  >
                    {pregameText.levels[value]}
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
            {pregameText.start}
          </button>
          {import.meta.env.VITE_DUO_PARTY === "true" &&
            (slug === "snakes-ladders" || isTable(slug) || enabled(slug)) &&
            typeof RTCPeerConnection !== "undefined" && (
              <button
                type="button"
                class="duo-button"
                onPointerDown={() => void import("../online/party/Party")}
                onFocus={() => void import("../online/party/Party")}
                onClick={() =>
                  services.router.push(
                    "party",
                    slug === "snakes-ladders"
                      ? { snakes: true }
                      : isTable(slug) || enabled(slug)
                        ? { game: slug }
                        : {},
                  )
                }
              >
                {pregameText.withFriends}
              </button>
            )}
        </>
      )}
    </Screen>
  );
}
