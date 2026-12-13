import { Button, Screen } from "@web-games/kit";
import {
  dateFromUtcMs,
  displayStreak,
  formatDate,
  parseOptionsKey,
  resultKey,
  totalStars,
  VARIANT_IDS,
} from "@web-games/solitaire-core";
import { useEnv } from "../app/AppContext";
import { ArtImage } from "../art/ArtImage";
import { KeyArtFallback, TileFallback } from "../art/fallbacks";
import { GAME_TAGLINE } from "../brand";
import { Icon } from "../components/icons";
import { SoundToggle } from "../components/SoundToggle";
import { BRAND, gameTitle, VARIANT_BLURBS, VARIANT_NAMES } from "../copy";
import { formatTime } from "../game/engine";
import { useProfile } from "../state/profile";

export function HomeScreen() {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const today = dateFromUtcMs(env.now());
  const streak = displayStreak(profile.daily.streak, today);
  const saved = [profile.settings.lastVariant, ...VARIANT_IDS]
    .map((variant) => ({ variant, game: profile.games[variant] }))
    .find((entry) => entry.game !== null);
  const savedOptions = saved?.game ? parseOptionsKey(saved.game.key) : null;
  const dailyDone = VARIANT_IDS.filter(
    (variant) => profile.daily.results[resultKey(today, variant)] !== undefined,
  ).length;

  const resume = (): void => {
    if (!saved?.game || !savedOptions) return;
    env.router.push("game", {
      deal: { options: savedOptions, seed: saved.game.seed },
      dailyDate: saved.game.dailyDate,
      resume: true,
    });
  };

  return (
    <Screen name="home" class="home">
      <div class="home-hero">
        <ArtImage slot="key-art" class="home-hero-art" fallback={<KeyArtFallback />} />
        <SoundToggle class="home-sound" />
        <div class="home-hero-text">
          <h1 data-testid="brand">{BRAND}</h1>
          <p>{GAME_TAGLINE}</p>
        </div>
      </div>
      <div class="home-body">
        {saved?.game && savedOptions ? (
          <section class="panel continue" aria-label="Continue">
            <div>
              <h2>Continue your game</h2>
              <p>
                {gameTitle(savedOptions)} · {formatTime(saved.game.seconds)} played
              </p>
            </div>
            <Button variant="primary" size="large" onClick={resume}>
              Continue
            </Button>
          </section>
        ) : null}
        <section aria-label="Choose a game" class="tiles">
          {VARIANT_IDS.map((variant) => (
            <button
              key={variant}
              type="button"
              class="tile"
              data-testid={`tile-${variant}`}
              onClick={() => env.router.push("picker", { variant })}
            >
              <ArtImage
                slot={`tile-${variant}`}
                class="tile-art"
                fallback={<TileFallback variant={variant} />}
              />
              <span class="tile-name">{VARIANT_NAMES[variant]}</span>
              <span class="tile-blurb">{VARIANT_BLURBS[variant]}</span>
            </button>
          ))}
        </section>
        <button
          type="button"
          class="panel daily-card"
          data-testid="daily-card"
          onClick={() => env.router.push("daily")}
        >
          <ArtImage
            slot="daily-medallion"
            class="daily-medal"
            fallback={<Icon name="calendar" size={28} />}
          />
          <span class="daily-text">
            <strong>Daily deals</strong>
            <span>
              {dailyDone} of 3 solved today · streak {streak} {streak === 1 ? "day" : "days"}
            </span>
          </span>
          <Icon name="play" />
        </button>
        <nav class="home-links" aria-label="More">
          <button type="button" class="link-btn" onClick={() => env.router.push("stats")}>
            <Icon name="stats" /> Statistics
          </button>
          <button type="button" class="link-btn" onClick={() => env.router.push("collection")}>
            <Icon name="cards" /> Collection ({totalStars(profile.stars)}★)
          </button>
          <button type="button" class="link-btn" onClick={() => env.router.push("howto")}>
            <Icon name="help" /> How to play
          </button>
          <button type="button" class="link-btn" onClick={() => env.router.push("settings")}>
            <Icon name="settings" /> Settings
          </button>
        </nav>
        <p class="today-line">Today: {formatDate(today)}</p>
      </div>
    </Screen>
  );
}
