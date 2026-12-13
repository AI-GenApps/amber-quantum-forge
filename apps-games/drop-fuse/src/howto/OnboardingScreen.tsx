import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/env";
import { GAME_TITLE } from "../brand";
import { t } from "../strings";
import { HowToStep } from "./HowToSteps";
import { STEP_KEYS } from "./steps";

/** First launch: the four rules, one at a time. Skipping or finishing both mark it as seen. */
export function OnboardingScreen() {
  const { services, router, feedback } = useApp();
  const [index, setIndex] = useState(0);
  const last = index === STEP_KEYS.length - 1;
  const done = (): void => {
    services.finishOnboarding();
    router.reset("home");
  };
  return (
    <Screen name="onboarding" class="df-screen df-onboarding">
      <header class="df-header">
        <h1 class="df-title">{GAME_TITLE}</h1>
        <div class="df-header-right">
          <Button variant="ghost" onClick={done}>
            {t("onboarding.skip")}
          </Button>
        </div>
      </header>
      <div class="df-scroll df-center">
        <HowToStep step={STEP_KEYS[index] as (typeof STEP_KEYS)[number]} />
        <p class="df-muted" aria-live="polite">
          {t("onboarding.step", { n: index + 1, total: STEP_KEYS.length })}
        </p>
      </div>
      <Button
        variant="primary"
        size="large"
        fullWidth
        onClick={() => {
          feedback.emit("button");
          if (last) done();
          else setIndex(index + 1);
        }}
      >
        {last ? t("onboarding.start") : t("onboarding.next")}
      </Button>
    </Screen>
  );
}
