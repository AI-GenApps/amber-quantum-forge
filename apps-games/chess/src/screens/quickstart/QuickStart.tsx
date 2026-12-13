import { useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSave } from "../../app/hooks";
import { Icon } from "../../components/icons";
import { ConfirmSheet } from "../../game/GameSheets";
import { t } from "../../strings";
import { routeOfConfig } from "./config";
import { configSubtitle, gameSummary } from "./summary";

export type QuickStartDesign = "classic" | "studio";

/** A small cog: the quick start's "Change setup" opens the setup screen with the last setup. */
function Gear() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={22}
      height={22}
      fill="none"
      stroke="currentColor"
      stroke-width={2}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1.8" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </svg>
  );
}

/**
 * The top action of Home. A game in progress shows Continue with its summary and a compact "+ New";
 * otherwise Quick Play repeats the last setup (subtitle) and a gear opens the setup screen with it.
 * Nothing renders until there is a game or a remembered setup: Home keeps its own primary action.
 */
export function QuickStart({ design }: { readonly design: QuickStartDesign }) {
  const { router, timing } = useApp();
  const { game, lastGameConfig: config } = useSave();
  const [asking, setAsking] = useState(false);
  if (game === null && config === null) return null;

  const startNew = (): void => {
    if (config !== null) router.push("game", routeOfConfig(config, timing.nowMs()));
  };
  const continueGame = (): void => {
    if (game === null) return;
    router.push("game", { mode: game.mode, opponent: game.opponent, side: "white", resume: true });
  };
  const newGame = (): void => {
    if (game !== null && game.moves.length > 0) setAsking(true);
    else startNew();
  };

  const setupText = config === null ? "" : configSubtitle(config);
  const subtitle = game === null ? setupText : gameSummary(game);
  return (
    <section
      class={`ch-quick ch-quick--${design}`}
      data-quick-start={game === null ? "play" : "continue"}
      aria-label={t("quick.title")}
    >
      <button
        type="button"
        class={`wg-btn wg-btn--primary wg-btn--large ch-quick-main${
          game === null ? "" : " ch-home-continue"
        }`}
        data-quick-main="true"
        onClick={game === null ? startNew : continueGame}
      >
        <span class="ch-quick-copy">
          <span class="ch-quick-title">{t(game === null ? "quick.play" : "home.continue")}</span>
          <span class="ch-quick-sub" data-quick-subtitle="true">
            {subtitle}
          </span>
        </span>
        <Icon name={game === null ? "play" : "next"} size={20} />
      </button>
      {game !== null && config !== null ? (
        <button
          type="button"
          class="wg-btn wg-btn--secondary ch-quick-side ch-quick-new"
          data-quick-new="true"
          aria-label={t("quick.newLabel")}
          onClick={newGame}
        >
          {t("quick.new")}
        </button>
      ) : null}
      {game === null && config !== null ? (
        <button
          type="button"
          class="wg-btn wg-btn--secondary ch-quick-side ch-quick-gear"
          data-quick-setup="true"
          aria-label={t("quick.setup")}
          onClick={() => router.push("setup", { mode: config.mode, prefill: config })}
        >
          <Gear />
        </button>
      ) : null}
      <ConfirmSheet
        open={asking}
        title={t("quick.confirmTitle")}
        body={t("quick.confirmBody")}
        confirmLabel={t("quick.confirmYes")}
        danger
        onConfirm={() => {
          setAsking(false);
          startNew();
        }}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}
