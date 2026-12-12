import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { GAME_TITLE } from "../brand";
import { Icon, type IconName } from "../components/icons";
import { StudioKnightArtwork } from "../design/StudioKnightArtwork";
import { selectDaily } from "../state/selectors";
import { t } from "../strings";

const NAVIGATION: ReadonlyArray<{
  readonly route: "stats" | "history" | "settings" | "about" | "howto";
  readonly icon: IconName;
  readonly label: "home.stats" | "home.history" | "home.settings" | "home.about" | "home.howto";
}> = [
  { route: "stats", icon: "stats", label: "home.stats" },
  { route: "history", icon: "history", label: "home.history" },
  { route: "settings", icon: "settings", label: "home.settings" },
  { route: "about", icon: "info", label: "home.about" },
  { route: "howto", icon: "book", label: "home.howto" },
];

function ModeLink({
  route,
  icon,
  label,
  onActivate,
}: {
  readonly route: "online" | "pass" | "puzzles";
  readonly icon: IconName;
  readonly label: string;
  readonly onActivate: () => void;
}) {
  return (
    <button type="button" class="studio-mode" data-mode={route} onClick={onActivate}>
      <span class="studio-mode-icon" aria-hidden="true">
        <Icon name={icon} size={19} />
      </span>
      <span class="studio-mode-label">{label}</span>
      <Icon name="chevron" size={17} />
    </button>
  );
}

export function StudioHome() {
  const { router, services } = useApp();
  const save = useSave();
  const daily = selectDaily(save, services.today());
  const continuing = save.game !== null;
  const play = (): void => {
    if (save.game !== null) {
      router.push("game", {
        mode: save.game.mode,
        opponent: save.game.opponent,
        side: "white",
        resume: true,
      });
      return;
    }
    router.push("setup", { mode: "ai" });
  };

  return (
    <Screen name="home" class="ch-screen ch-home ch-studio-home">
      <header class="studio-topbar">
        <div class="studio-wordmark">
          <span class="studio-wordmark-index" aria-hidden="true">
            64
          </span>
          <span>{GAME_TITLE}</span>
          <span class="studio-wordmark-slash" aria-hidden="true">
            /
          </span>
          <span class="studio-wordmark-edition">{t("design.studio")}</span>
        </div>
        <button
          type="button"
          class="studio-settings-button"
          aria-label={t("home.settings")}
          onClick={() => router.push("settings")}
        >
          <Icon name="settings" size={20} />
        </button>
      </header>

      <section class="studio-hero" aria-labelledby="studio-title">
        <div class="studio-hero-copy">
          <p class="studio-kicker">
            <span aria-hidden="true">01</span> {t("studio.kicker")}
          </p>
          <h1 id="studio-title" class="studio-title">
            {t("studio.titleFirst")}
            <br />
            {t("studio.titleSecond")}
          </h1>
          <p class="studio-tagline">{t("studio.tagline")}</p>
        </div>
        <div class="studio-art-wrap">
          <StudioKnightArtwork className="studio-artwork" />
        </div>
      </section>

      <main class="studio-content">
        <Button variant="primary" size="large" fullWidth onClick={play} class="studio-play-button">
          <span class="studio-play-index" aria-hidden="true">
            {continuing ? "↗" : "01"}
          </span>
          <span>{t(continuing ? "home.continue" : "home.play")}</span>
          <Icon name="next" size={20} />
        </Button>

        <section class="studio-mode-grid" aria-label={t("home.more")}>
          <ModeLink
            route="online"
            icon="globe"
            label={t("home.online")}
            onActivate={() => router.push("online")}
          />
          <ModeLink
            route="pass"
            icon="people"
            label={t("home.pass")}
            onActivate={() => router.push("setup", { mode: "pass" })}
          />
          <ModeLink
            route="puzzles"
            icon="puzzle"
            label={t("home.puzzles")}
            onActivate={() => router.push("chapters")}
          />
        </section>

        <button
          type="button"
          class="studio-daily-button"
          data-daily-card="true"
          aria-label={t(daily.solved ? "home.dailySolvedLabel" : "home.dailyLabel", {
            count: daily.streak,
          })}
          onClick={() => router.push("daily")}
        >
          <Card tone="raised">
            <span class="studio-daily-inner">
              <span class="studio-daily-mark" aria-hidden="true">
                <Icon name={daily.solved ? "check" : "flame"} size={19} />
              </span>
              <span class="studio-daily-copy">
                <span class="studio-daily-kicker">{t("studio.dailyKicker")}</span>
                <span class="studio-daily-title">{t("home.daily")}</span>
                <span class="studio-daily-status">
                  {daily.solved ? t("home.dailySolved") : t("home.dailyOpen")}
                </span>
              </span>
              <span class="studio-daily-streak" data-streak={daily.streak}>
                <span>{daily.streak}</span>
                <span>{t("studio.streak")}</span>
              </span>
              <Icon name="chevron" size={17} />
            </span>
          </Card>
        </button>
      </main>

      <nav class="studio-navigation" aria-label={t("home.more")}>
        {NAVIGATION.map((entry) => (
          <button
            key={entry.route}
            type="button"
            class="studio-nav-item"
            data-route={entry.route}
            onClick={() =>
              entry.route === "howto"
                ? router.push("howto", { page: "board" })
                : router.push(entry.route)
            }
          >
            <Icon name={entry.icon} size={19} />
            <span>{t(entry.label)}</span>
          </button>
        ))}
      </nav>
    </Screen>
  );
}
