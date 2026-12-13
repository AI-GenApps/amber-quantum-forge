import { SyncBadge } from "@web-games/arcade-online";
import { core, decodeMoves } from "@web-games/hex-hive-core";
import { Button, Modal, Screen } from "@web-games/kit";
import { useMemo, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { ArtImage } from "../art/ArtImage";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { useSignal } from "../state/signal";
import { t } from "../strings";

const dailyLine = (status: string, score: number | undefined): string => {
  switch (status) {
    case "in-progress":
      return t("home.dailyInProgress");
    case "done":
      return t("home.dailyDone", { score: (score ?? 0).toLocaleString("en-US") });
    case "used":
      return t("home.dailyUsed");
    default:
      return t("home.dailyAvailable");
  }
};

export function HomeScreen() {
  const { router, session, profile, today, files, online } = useApp();
  const data = useSignal(profile.signal);
  const [confirm, setConfirm] = useState(false);
  const resume = data.save.resume;
  const summary = useMemo(() => {
    if (!resume) return null;
    const decoded = decodeMoves(resume.moves);
    const moves = decoded.ok ? decoded.moves : [];
    return { moves: moves.length, score: core.replay(resume.seed, moves).score };
  }, [resume]);
  const status = profile.dailyStatus(today());

  const startNew = (): void => {
    setConfirm(false);
    session.startClassic();
    router.push("game");
  };
  const open = (name: "daily" | "howto" | "stats" | "settings" | "credits") => () =>
    router.push(name);

  return (
    <Screen name="home" class="hh-screen hh-home">
      <main class="hh-column hh-home-column">
        <ArtImage slot="key-art" class="hh-keyart" files={files} />
        <div class="hh-titleblock">
          <h1 class="hh-display">{GAME_TITLE}</h1>
          <p class="hh-muted">{GAME_TAGLINE}</p>
        </div>
        <nav class="hh-stack" aria-label="Main menu">
          {resume && summary ? (
            <Button
              size="large"
              fullWidth
              onClick={() => {
                if (session.continueSaved()) router.push("game");
              }}
            >
              <span class="hh-btn-title">{t("home.continue")}</span>
              <span class="hh-btn-detail">
                {t("home.continueDetail", {
                  mode: resume.mode === "daily" ? t("home.daily") : t("game.mode.classic"),
                  moves: summary.moves,
                  score: summary.score.toLocaleString("en-US"),
                })}
              </span>
            </Button>
          ) : null}
          <Button
            size="large"
            fullWidth
            variant={resume ? "secondary" : "primary"}
            onClick={() => (resume ? setConfirm(true) : startNew())}
          >
            {t("home.newGame")}
          </Button>
          <Button size="large" fullWidth variant="secondary" onClick={open("daily")}>
            <span class="hh-btn-title">{t("home.daily")}</span>
            <span class="hh-btn-detail">{dailyLine(status, data.save.daily?.score)}</span>
          </Button>
          <div class="hh-grid2">
            <Button variant="secondary" onClick={open("howto")}>
              {t("home.howTo")}
            </Button>
            <Button variant="secondary" onClick={open("stats")}>
              {t("home.stats")}
            </Button>
            <Button variant="secondary" onClick={open("settings")}>
              {t("home.settings")}
            </Button>
            <Button variant="secondary" onClick={open("credits")}>
              {t("home.credits")}
            </Button>
          </div>
        </nav>
        {online.configured ? (
          <div class="hh-sync">
            <SyncBadge online={online} />
          </div>
        ) : null}
      </main>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("home.replaceTitle")}>
        <p class="hh-body">
          {resume?.mode === "daily" ? t("home.replaceDaily") : t("home.replaceBody")}
        </p>
        <div class="hh-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={startNew}>
            {t("home.replaceConfirm")}
          </Button>
        </div>
      </Modal>
    </Screen>
  );
}
