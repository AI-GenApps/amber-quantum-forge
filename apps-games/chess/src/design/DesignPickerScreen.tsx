import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { clearRoomLink } from "../online/deeplink";
import { t } from "../strings";
import { continueAfterDesignChoice } from "./continue";
import { DesignPicker } from "./DesignPicker";
import type { AppDesign } from "./types";

export function DesignPickerScreen({ joinCode }: { readonly joinCode?: string | undefined }) {
  const { router, services } = useApp();
  const [selected, setSelected] = useState<AppDesign | null>(null);
  const [saving, setSaving] = useState(false);
  const continueToGame = (): void => {
    if (selected === null || saving) return;
    setSaving(true);
    services.state.setAppDesign(selected);
    void services.store.flush().then(() => {
      const onboardingDone = services.state.save.get().onboardingDone;
      if (onboardingDone && typeof window !== "undefined") {
        clearRoomLink(window.location, window.history);
      }
      continueAfterDesignChoice(router, onboardingDone, joinCode);
    });
  };
  return (
    <Screen name="designPicker" class="ch-screen ch-design-screen">
      <main class="ch-design-chooser" data-design-chooser>
        <header class="ch-design-heading">
          <p class="ch-design-eyebrow">{t("design.eyebrow")}</p>
          <h1 class="ch-design-title">{t("design.title")}</h1>
          <p class="ch-design-intro">{t("design.intro")}</p>
        </header>
        <DesignPicker selected={selected} onPick={setSelected} />
        <p class="ch-design-pairing">{t("design.studioPairing")}</p>
        <Button
          variant="primary"
          fullWidth
          disabled={selected === null || saving}
          onClick={continueToGame}
        >
          {t("common.continue")}
        </Button>
      </main>
    </Screen>
  );
}
