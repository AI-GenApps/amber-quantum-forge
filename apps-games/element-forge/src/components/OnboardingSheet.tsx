import { Button, Modal } from "@web-games/kit";
import { useState } from "preact/hooks";
import { t } from "../strings";
import { Swatch } from "./Swatch";

export interface OnboardingSheetProps {
  readonly open: boolean;
  readonly onDone: () => void;
}

const STEPS = [
  { title: "onboarding.step1Title", body: "onboarding.step1Body", tiers: [0, 0, 1] },
  { title: "onboarding.step2Title", body: "onboarding.step2Body", tiers: [1, 1, 2] },
  { title: "onboarding.step3Title", body: "onboarding.step3Body", tiers: [-1, 3, 4] },
] as const;

/** Three short cards shown once, on the first launch. */
export function OnboardingSheet({ open, onDone }: OnboardingSheetProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step] ?? STEPS[0];
  const last = step === STEPS.length - 1;
  return (
    <Modal open={open} onClose={onDone} title={t("onboarding.title")} dismissOnBackdrop={false}>
      <div class="ef-result" data-onboarding-step={step + 1}>
        <p class="ef-muted">{t("onboarding.step", { n: step + 1, total: STEPS.length })}</p>
        <div class="ef-hero" aria-hidden="true">
          {current.tiers.map((tier, index) => (
            <Swatch key={`${step}-${index}`} tier={tier} />
          ))}
        </div>
        <h3 class="ef-h2">{t(current.title)}</h3>
        <p>{t(current.body)}</p>
        <div class="ef-actions">
          {last ? null : (
            <Button variant="secondary" onClick={onDone}>
              {t("common.skip")}
            </Button>
          )}
          <Button
            onClick={() => {
              if (last) onDone();
              else setStep(step + 1);
            }}
          >
            {last ? t("onboarding.start") : t("common.next")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
