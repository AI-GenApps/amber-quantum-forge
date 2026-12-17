import { Screen } from "@web-games/kit";
import { useApp } from "../app/env";
import { TileFace } from "../board/Tile";
import { TIER_NAMES } from "../board/tiers";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { HowToStep } from "./HowToSteps";
import { STEP_KEYS } from "./steps";

export function TierLadder({ reached }: { readonly reached?: number }) {
  return (
    <ol class="df-ladder" aria-label={t("howto.tiers")}>
      {TIER_NAMES.map((name, index) => (
        <li
          key={name}
          class="df-ladder-item"
          data-reached={reached === undefined ? undefined : index + 1 <= reached}
          aria-label={
            reached === undefined
              ? undefined
              : `${name}, ${index + 1 <= reached ? t("stats.tierReached") : t("stats.tierLocked")}`
          }
        >
          <div
            class="df-chip"
            style={{ "--bg": `var(--df-t${index + 1})`, "--fg": `var(--df-l${index + 1})` }}
            aria-hidden="true"
          >
            <TileFace tier={index + 1} />
          </div>
          <span>{name}</span>
        </li>
      ))}
    </ol>
  );
}

export function HowToScreen() {
  const { playgama } = useApp();
  const showKeyboardHints = !playgama || playgama.isDesktop;
  return (
    <Screen name="howto" class="df-screen">
      <ScreenHeader title={t("howto.title")} />
      <div class="df-scroll">
        {STEP_KEYS.map((step) => (
          <HowToStep key={step} step={step} />
        ))}
        <h2 class="df-subtitle">{t("howto.tiers")}</h2>
        <TierLadder />
        <p class="df-body">{t("howto.scoring")}</p>
        {showKeyboardHints ? <p class="df-body">{t("howto.keys")}</p> : null}
      </div>
    </Screen>
  );
}
