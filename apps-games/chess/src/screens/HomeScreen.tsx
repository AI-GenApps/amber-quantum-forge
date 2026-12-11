import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Emblem } from "../art/fallbacks";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { Backdrop } from "../components/Backdrop";
import { Icon, type IconName } from "../components/icons";
import { selectDaily } from "../state/selectors";
import { t } from "../strings";

const FOOTER: ReadonlyArray<{
  readonly route: "stats" | "history" | "settings" | "about";
  readonly icon: IconName;
  readonly label: "home.stats" | "home.history" | "home.settings" | "home.about";
}> = [
  { route: "stats", icon: "stats", label: "home.stats" },
  { route: "history", icon: "history", label: "home.history" },
  { route: "settings", icon: "settings", label: "home.settings" },
  { route: "about", icon: "info", label: "home.about" },
];

export function HomeScreen() {
  const { router, services } = useApp();
  const save = useSave();
  const daily = selectDaily(save, services.today());
  return (
    <Screen name="home" class="ch-screen ch-home">
      <Backdrop slot="key-art" />
      <div class="ch-home-hero">
        <Emblem class="ch-emblem" />
        <h1 class="ch-brand">{GAME_TITLE}</h1>
        <p class="ch-tagline">{GAME_TAGLINE}</p>
      </div>
      <div class="ch-home-main">
        {save.game !== null ? (
          <Button
            variant="primary"
            size="large"
            fullWidth
            onClick={() =>
              router.push("game", {
                mode: save.game?.mode ?? "ai",
                opponent: save.game?.opponent ?? null,
                side: "white",
                resume: true,
              })
            }
          >
            {t("home.continue")}
          </Button>
        ) : null}
        <Button
          variant={save.game === null ? "primary" : "secondary"}
          size="large"
          fullWidth
          onClick={() => router.push("setup", { mode: "ai" })}
        >
          {t("home.play")}
        </Button>
        <Button variant="secondary" size="large" fullWidth onClick={() => router.push("online")}>
          <Icon name="globe" /> {t("home.online")}
        </Button>
        <div class="ch-home-pair">
          <Button
            variant="secondary"
            size="large"
            fullWidth
            onClick={() => router.push("setup", { mode: "pass" })}
          >
            <Icon name="people" /> {t("home.pass")}
          </Button>
          <Button
            variant="secondary"
            size="large"
            fullWidth
            onClick={() => router.push("chapters")}
          >
            <Icon name="puzzle" /> {t("home.puzzles")}
          </Button>
        </div>
        <button
          type="button"
          class="ch-daily-btn"
          data-daily-card="true"
          onClick={() => router.push("daily")}
          aria-label={t(daily.solved ? "home.dailySolvedLabel" : "home.dailyLabel", {
            count: daily.streak,
          })}
        >
          <Card tone="raised">
            <span class="ch-daily-head">
              <span class="ch-daily-title">{t("home.daily")}</span>
              {daily.solved ? <Icon name="check" size={20} /> : null}
            </span>
            <span class="ch-streak-line" data-streak={daily.streak}>
              <Icon name="flame" size={18} />
              {daily.streak > 0 ? t("home.streak", { count: daily.streak }) : t("home.streakNone")}
            </span>
            <span class="ch-muted">
              {daily.solved ? t("home.dailySolved") : t("home.dailyOpen")}
            </span>
          </Card>
        </button>
      </div>
      <nav class="ch-home-foot" aria-label={t("home.more")}>
        {FOOTER.map((entry) => (
          <button
            key={entry.route}
            type="button"
            class="ch-foot-btn"
            data-route={entry.route}
            onClick={() => router.push(entry.route)}
          >
            <Icon name={entry.icon} />
            <span>{t(entry.label)}</span>
          </button>
        ))}
        <button
          type="button"
          class="ch-foot-btn"
          data-route="howto"
          onClick={() => router.push("howto", { page: "board" })}
        >
          <Icon name="book" />
          <span>{t("home.howto")}</span>
        </button>
      </nav>
    </Screen>
  );
}
