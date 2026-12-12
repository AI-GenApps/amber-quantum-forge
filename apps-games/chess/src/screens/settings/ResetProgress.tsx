import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { ConfirmSheet } from "../../game/GameSheets";
import { t } from "../../strings";

/** The danger action at the foot of Settings: two confirmations, then a clean start. */
export function ResetProgress() {
  const { services, router } = useApp();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  return (
    <section class="ch-group ch-settings-danger" aria-label={t("settings.reset")}>
      <p class="ch-muted">{t("settings.resetHint")}</p>
      <Button variant="danger" fullWidth onClick={() => setStep(1)}>
        {t("settings.reset")}
      </Button>
      <ConfirmSheet
        open={step === 1}
        title={t("reset.title")}
        body={t("reset.body")}
        confirmLabel={t("reset.next")}
        danger
        onConfirm={() => setStep(2)}
        onCancel={() => setStep(0)}
      />
      <ConfirmSheet
        open={step === 2}
        title={t("reset.finalTitle")}
        body={t("reset.finalBody")}
        confirmLabel={t("reset.confirm")}
        danger
        onConfirm={() => {
          setStep(0);
          void services.reset().then(() => router.reset("designPicker"));
        }}
        onCancel={() => setStep(0)}
      />
    </section>
  );
}
