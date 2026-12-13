import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { ArtImage } from "../art/ArtImage";
import { GAME_TITLE } from "../brand";
import { DirectionDiagram, MergeDiagram } from "../howto/Diagram";
import { t } from "../strings";

const STEPS = [1, 2, 3] as const;

export function OnboardingScreen() {
  const { router, profile, files } = useApp();
  const [index, setIndex] = useState(0);
  const step = STEPS[index] ?? 1;
  const last = index === STEPS.length - 1;
  const finish = (): void => {
    profile.markOnboarded();
    router.reset("home");
  };
  return (
    <Screen name="onboarding" class="hh-screen hh-center">
      <main class="hh-column hh-onboarding">
        <h1 class="hh-display">{GAME_TITLE}</h1>
        <p class="hh-muted">{t("onboarding.step", { step, total: STEPS.length })}</p>
        <div class="hh-onboarding-art">
          {step === 1 ? <DirectionDiagram /> : null}
          {step === 2 ? <MergeDiagram tier={2} /> : null}
          {step === 3 ? (
            <ArtImage slot="daily-medallion" class="hh-medallion" files={files} />
          ) : null}
        </div>
        <h2 class="hh-step-title">{t(`onboarding.${step}.title`)}</h2>
        <p class="hh-body">{t(`onboarding.${step}.body`)}</p>
        <div class="hh-actions">
          {last ? null : (
            <Button variant="ghost" onClick={finish}>
              {t("onboarding.skip")}
            </Button>
          )}
          <Button onClick={last ? finish : () => setIndex(index + 1)}>
            {last ? t("onboarding.start") : t("onboarding.next")}
          </Button>
        </div>
      </main>
    </Screen>
  );
}
