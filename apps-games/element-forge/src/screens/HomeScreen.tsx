import { bookTiers, ELEMENT_COUNT } from "@web-games/element-forge-core";
import { Button, Modal, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useAppSave, useToday } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import { ChevronIcon } from "../components/icons";
import { OnboardingSheet } from "../components/OnboardingSheet";
import { dailyOf, dailyState, startClassic } from "../state/progress";
import { decodeRun } from "../state/runInfo";
import { t } from "../strings";

interface EntryProps {
  readonly id: string;
  readonly title: string;
  readonly hint?: string;
  readonly primary?: boolean;
  readonly onClick: () => void;
}

function Entry({ id, title, hint, primary = false, onClick }: EntryProps) {
  return (
    <button
      type="button"
      class={primary ? "ef-entry ef-entry--primary" : "ef-entry"}
      data-entry={id}
      onClick={onClick}
    >
      <span class="ef-entry__main">
        <span class="ef-entry__title">{title}</span>
        {hint ? <span class="ef-entry__hint">{hint}</span> : null}
      </span>
      <ChevronIcon />
    </button>
  );
}

export function HomeScreen() {
  const env = useApp();
  const save = useAppSave();
  const today = useToday();
  const [confirm, setConfirm] = useState(false);

  const classic = save.classic ? decodeRun(save.classic) : null;
  const daily = dailyOf(save, today);
  const dailyHint =
    dailyState(save, today) === "new"
      ? t("home.dailyNew")
      : daily?.status === "playing"
        ? t("home.dailyPlaying")
        : t("home.dailyDone", { score: daily?.score ?? 0 });

  const play = (): void => {
    env.store.update((current) => startClassic(current, env.randomSeed()));
    setConfirm(false);
    env.router.push("game", { mode: "classic" });
  };

  return (
    <Screen name="home">
      <div class="ef-col">
        <header>
          <h1 class="ef-title">{t("app.title")}</h1>
          <p class="ef-tagline">{t("app.tagline")}</p>
        </header>
        <div class="ef-keyart" data-key-art="true">
          <ArtImage slot="key-art" />
        </div>
        <nav class="ef-menu" aria-label={t("app.title")}>
          {classic ? (
            <Entry
              primary
              id="continue"
              title={t("home.continue")}
              hint={t("home.continueHint", { score: classic.score, moves: classic.moves })}
              onClick={() => env.router.push("game", { mode: "classic" })}
            />
          ) : null}
          {classic ? (
            <Entry id="new" title={t("home.new")} onClick={() => setConfirm(true)} />
          ) : (
            <Entry primary id="new" title={t("home.new")} onClick={play} />
          )}
          <Entry
            id="daily"
            title={t("home.daily")}
            hint={dailyHint}
            onClick={() => env.router.push("daily")}
          />
          <Entry
            id="book"
            title={t("home.book")}
            hint={t("home.bookHint", {
              found: bookTiers(save.profile.book).length,
              total: ELEMENT_COUNT,
            })}
            onClick={() => env.router.push("book")}
          />
          <div class="ef-pair">
            <Entry id="stats" title={t("home.stats")} onClick={() => env.router.push("stats")} />
            <Entry id="howto" title={t("home.howto")} onClick={() => env.router.push("howto")} />
            <Entry
              id="settings"
              title={t("home.settings")}
              onClick={() => env.router.push("settings")}
            />
            <Entry
              id="credits"
              title={t("home.credits")}
              onClick={() => env.router.push("credits")}
            />
          </div>
        </nav>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("home.newConfirmTitle")}>
        <p class="ef-body">{t("home.newConfirmBody")}</p>
        <div class="ef-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={play}>
            {t("home.newConfirmYes")}
          </Button>
        </div>
      </Modal>
      <OnboardingSheet
        open={!save.onboarded}
        onDone={() => env.store.update((current) => ({ ...current, onboarded: true }))}
      />
    </Screen>
  );
}
