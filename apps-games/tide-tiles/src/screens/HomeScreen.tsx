import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useMeta, useSave } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import { HeroFallback, WaveBackdrop } from "../art/Scenes";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { AppSheet } from "../components/AppSheet";
import { Icon, type IconName } from "../components/icons";
import { dailyStatus } from "../daily/daily";
import { t } from "../strings";

const dailyLine = (status: ReturnType<typeof dailyStatus>): string =>
  status.kind === "done"
    ? t("screen.home.dailyDone", { score: status.score.toLocaleString("en-US") })
    : status.kind === "inProgress"
      ? t("screen.home.dailyResume")
      : t("screen.home.dailyFresh");

function NavButton({
  icon,
  label,
  onClick,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <button type="button" class="tt-navbtn" onClick={onClick}>
      <Icon name={icon} size={22} />
      <span>{label}</span>
    </button>
  );
}

export function HomeScreen() {
  const { router, services } = useApp();
  const save = useSave();
  const meta = useMeta();
  const [confirm, setConfirm] = useState(false);
  const status = dailyStatus(save, meta, services.today());
  const startNew = (): void => router.push("game", { mode: "classic", resume: false });
  return (
    <main class="tt-screen tt-home" data-screen="home">
      <div class="tt-backdrop" aria-hidden="true">
        <ArtImage slot="backdrop" fallback={<WaveBackdrop />} />
      </div>
      <header class="tt-home-head">
        <h1 class="tt-brand">{GAME_TITLE}</h1>
        <p class="tt-tagline">{GAME_TAGLINE}</p>
      </header>
      <div class="tt-hero">
        <ArtImage slot="key-art" fallback={<HeroFallback />} />
      </div>
      <div class="tt-menu">
        {save.run !== null ? (
          <Button
            size="large"
            fullWidth
            onClick={() => router.push("game", { mode: "classic", resume: true })}
          >
            {t("screen.home.continue")}
          </Button>
        ) : null}
        <Button
          size="large"
          fullWidth
          variant={save.run !== null ? "secondary" : "primary"}
          onClick={() => (save.run !== null ? setConfirm(true) : startNew())}
        >
          {t("screen.home.newGame")}
        </Button>
        <button
          type="button"
          class="tt-daily-card"
          data-daily-card
          onClick={() => router.push("daily")}
        >
          <Icon name="calendar" size={26} />
          <span class="tt-daily-text">
            <span class="tt-daily-title">{t("screen.daily.title")}</span>
            <span class="tt-daily-line">{dailyLine(status)}</span>
          </span>
          <Icon name="chevron" size={20} />
        </button>
        <div class="tt-navrow">
          <NavButton
            icon="stats"
            label={t("screen.stats.title")}
            onClick={() => router.push("stats")}
          />
          <NavButton
            icon="help"
            label={t("screen.howto.nav")}
            onClick={() => router.push("howto")}
          />
          <NavButton
            icon="settings"
            label={t("screen.settings.title")}
            onClick={() => router.push("settings")}
          />
        </div>
      </div>
      <footer class="tt-home-foot">
        <p class="tt-muted">
          {t("screen.home.best", { score: save.bestScore.toLocaleString("en-US") })}
        </p>
        <button type="button" class="tt-link" onClick={() => router.push("credits")}>
          {t("screen.credits.title")}
        </button>
      </footer>
      <AppSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("screen.home.newTitle")}
        variant="modal"
      >
        <p class="tt-body">{t("screen.home.newBody")}</p>
        <div class="tt-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={() => {
              setConfirm(false);
              startNew();
            }}
          >
            {t("screen.home.newYes")}
          </Button>
        </div>
      </AppSheet>
    </main>
  );
}
