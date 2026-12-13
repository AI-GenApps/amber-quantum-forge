import { Button, Screen, Sheet } from "@web-games/kit";
import { useMemo, useState } from "preact/hooks";
import { useApp } from "../app/env";
import { useProfile } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import { GAME_TITLE } from "../brand";
import { Icon, type IconName } from "../components/icons";
import { dailyStatus, liveStreak } from "../state/daily";
import { t } from "../strings";
import { HomeHero } from "./HomeHero";

export function HomeScreen() {
  const { services, router, feedback } = useApp();
  const profile = useProfile();
  const [confirm, setConfirm] = useState(false);
  const { save } = profile;
  const today = services.today();
  const daily = dailyStatus(profile, today);
  const streak = liveStreak(profile, today);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the game in progress changes with the save
  const resume = useMemo(
    () => services.runs.resume("classic"),
    [services, save.current, profile.app.classic],
  );

  const go = (name: "stats" | "settings" | "howto" | "credits" | "daily"): void => {
    feedback.emit("button");
    router.push(name);
  };
  const startNew = (): void => {
    feedback.emit("button");
    services.runs.startClassic();
    setConfirm(false);
    router.push("game", { mode: "classic" });
  };
  const dailyMeta =
    daily.kind === "done"
      ? t("home.dailyDone", { score: daily.score })
      : daily.kind === "playing"
        ? t("home.dailyPlaying", { moves: daily.moves })
        : t("home.dailyReady");

  const tools: Array<[IconName, string, "stats" | "settings" | "howto" | "credits"]> = [
    ["chart", t("home.stats"), "stats"],
    ["help", t("home.howTo"), "howto"],
    ["gear", t("home.settings"), "settings"],
    ["spark", t("home.credits"), "credits"],
  ];

  return (
    <Screen name="home" class="df-screen df-home">
      <ArtImage slot="backdrop" class="df-backdrop" />
      <HomeHero />
      <h1 class="df-brand">{GAME_TITLE}</h1>
      <p class="df-tagline">{t("home.tagline")}</p>
      <div class="df-stack df-menu">
        {resume ? (
          <Button
            variant="primary"
            size="large"
            fullWidth
            onClick={() => {
              feedback.emit("button");
              router.push("game", { mode: "classic" });
            }}
          >
            <span class="df-btn-stack">
              <span>{t("home.continue")}</span>
              <small>
                {t("home.continueMeta", { moves: resume.state.moves, score: resume.state.score })}
              </small>
            </span>
          </Button>
        ) : null}
        <Button
          variant={resume ? "secondary" : "primary"}
          size="large"
          fullWidth
          onClick={() => (resume ? setConfirm(true) : startNew())}
        >
          {t("home.new")}
        </Button>
        <Button variant="secondary" size="large" fullWidth onClick={() => go("daily")}>
          <span class="df-btn-stack">
            <span>{t("home.daily")}</span>
            <small>{dailyMeta}</small>
          </span>
        </Button>
      </div>
      <p class="df-muted df-center-text">
        {t("home.best", { score: save.bestScore })}
        {streak > 0 ? ` · ${t("home.streak", { n: streak })}` : ""}
      </p>
      <nav class="df-tools">
        {tools.map(([icon, label, target]) => (
          <button key={target} type="button" class="df-tool" onClick={() => go(target)}>
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("menu.newGame")}
        variant="modal"
      >
        <p class="df-body">{t("menu.confirmNew")}</p>
        <div class="df-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={startNew}>
            {t("common.yes")}
          </Button>
        </div>
      </Sheet>
    </Screen>
  );
}
