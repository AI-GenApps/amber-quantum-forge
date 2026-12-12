import { Button, Card, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { GAME_TITLE } from "../brand";
import { Backdrop } from "../components/Backdrop";
import { clearRoomLink } from "../online/deeplink";
import { t } from "../strings";
import { GuidedBoard } from "./GuidedBoard";
import {
  advance,
  GUIDED_BOARDS,
  type GuidedId,
  guidedIdOf,
  type OnboardingStep,
  stepNumber,
  TOTAL_GUIDED,
} from "./machine";

type GuidedStep = Exclude<OnboardingStep, "welcome">;

const PROMPTS: Readonly<
  Record<
    GuidedStep,
    | "onboarding.move.prompt"
    | "onboarding.move.done"
    | "onboarding.mate.prompt"
    | "onboarding.mate.done"
  >
> = {
  move: "onboarding.move.prompt",
  moved: "onboarding.move.done",
  mate: "onboarding.mate.prompt",
  mated: "onboarding.mate.done",
};

const TITLES: Readonly<Record<GuidedId, "onboarding.move.title" | "onboarding.mate.title">> = {
  move: "onboarding.move.title",
  mate: "onboarding.mate.title",
};

interface GuidedProps {
  readonly step: GuidedStep;
  readonly guided: GuidedId;
  readonly onSolved: () => void;
  readonly onNext: () => void;
  readonly onFinish: () => void;
}

function Guided({ step, guided, onSolved, onNext, onFinish }: GuidedProps) {
  const solved = step === "moved" || step === "mated";
  return (
    <section class="ch-guided" data-step={step} aria-label={t(TITLES[guided])}>
      <Card tone="raised" title={t(TITLES[guided])}>
        <p class="ch-muted" data-onboarding-step={stepNumber(step)}>
          {t("onboarding.step", { n: stepNumber(step), total: TOTAL_GUIDED })}
        </p>
        <p class="ch-body" data-onboarding-prompt={step} aria-live="polite">
          {t(PROMPTS[step])}
        </p>
      </Card>
      <GuidedBoard key={guided} spec={GUIDED_BOARDS[guided]} onSolved={onSolved} />
      <div class="ch-actions">
        <Button variant="secondary" onClick={onFinish}>
          {t("onboarding.skip")}
        </Button>
        {solved ? (
          <Button variant="primary" onClick={step === "moved" ? onNext : onFinish}>
            {step === "moved" ? t("onboarding.next") : t("onboarding.start")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export function OnboardingScreen({ joinCode }: { readonly joinCode?: string | undefined }) {
  const { router, services } = useApp();
  const [step, setStep] = useState<OnboardingStep>("welcome");
  const finish = (): void => {
    services.state.completeOnboarding();
    if (joinCode !== undefined) {
      if (typeof window !== "undefined") clearRoomLink(window.location, window.history);
      router.reset("home");
      router.push("online", { joinCode });
      return;
    }
    if (router.canGoBack) router.pop();
    else router.reset("home");
  };
  const guided = guidedIdOf(step);
  return (
    <Screen name="onboarding" class="ch-screen ch-onboarding">
      <Backdrop slot="backdrop-studio" />
      <div class="ch-home-top">
        <h1 class="ch-brand">{GAME_TITLE}</h1>
      </div>
      {step === "welcome" || guided === null ? (
        <Card tone="raised" title={t("onboarding.title")}>
          <p class="ch-body">{t("onboarding.body")}</p>
          <div class="ch-actions">
            <Button variant="secondary" onClick={finish}>
              {t("onboarding.skip")}
            </Button>
            <Button variant="primary" onClick={() => setStep(advance(step, "start"))}>
              {t("onboarding.show")}
            </Button>
          </div>
        </Card>
      ) : (
        <Guided
          step={step}
          guided={guided}
          onSolved={() => setStep(advance(step, "solved"))}
          onNext={() => setStep(advance(step, "next"))}
          onFinish={finish}
        />
      )}
    </Screen>
  );
}
