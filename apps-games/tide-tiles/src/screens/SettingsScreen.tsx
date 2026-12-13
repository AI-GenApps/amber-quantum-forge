import { Button, Toggle } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSettings } from "../app/hooks";
import { AppSheet } from "../components/AppSheet";
import { ScreenHeader } from "../components/ScreenHeader";
import { accountEntry } from "../online/seam";
import { t } from "../strings";

function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ComponentChildren;
}) {
  return (
    <section class="tt-settings-group">
      <h2 class="tt-subtitle">{title}</h2>
      <div class="tt-settings-list">{children}</div>
    </section>
  );
}

export function SettingsScreen() {
  const { services, router } = useApp();
  const settings = useSettings();
  const [confirm, setConfirm] = useState(false);
  const flip = (key: "sound" | "haptics" | "reducedMotion" | "highContrast"): void => {
    void services.settings.toggle(key);
  };
  const flipMeta = (key: "colourBlind" | "showNumbers"): void => {
    services.meta.update((m) => ({ ...m, [key]: !m[key] }));
  };
  return (
    <main class="tt-screen tt-settings" data-screen="settings">
      <ScreenHeader title={t("screen.settings.title")} />
      <Section title={t("screen.settings.feel")}>
        <Toggle
          label={t("screen.settings.sound")}
          checked={settings.sound}
          onChange={() => flip("sound")}
        />
        <Toggle
          label={t("screen.settings.haptics")}
          checked={settings.haptics}
          onChange={() => flip("haptics")}
        />
      </Section>
      <Section title={t("screen.settings.display")}>
        <Toggle
          label={t("screen.settings.reducedMotion")}
          checked={settings.reducedMotion}
          onChange={() => flip("reducedMotion")}
        />
        <Toggle
          label={t("screen.settings.highContrast")}
          checked={settings.highContrast}
          onChange={() => flip("highContrast")}
        />
        <Toggle
          label={t("screen.settings.colourBlind")}
          checked={settings.colourBlind}
          onChange={() => flipMeta("colourBlind")}
        />
        <Toggle
          label={t("screen.settings.showNumbers")}
          checked={settings.showNumbers}
          onChange={() => flipMeta("showNumbers")}
        />
        <p class="tt-muted tt-hint">{t("screen.settings.displayHint")}</p>
      </Section>
      <Section title={t("screen.settings.help")}>
        <button type="button" class="tt-row" onClick={() => router.push("howto")}>
          {t("screen.howto.nav")}
        </button>
        <button type="button" class="tt-row" onClick={() => router.push("onboarding")}>
          {t("screen.settings.intro")}
        </button>
        <button type="button" class="tt-row" onClick={() => router.push("credits")}>
          {t("screen.credits.title")}
        </button>
      </Section>
      {accountEntry.enabled ? (
        <Section title={t("screen.settings.account")}>
          <button type="button" class="tt-row" data-account-entry>
            {t("screen.settings.account")}
          </button>
        </Section>
      ) : null}
      <Section title={t("screen.settings.data")}>
        <button type="button" class="tt-row tt-row--danger" onClick={() => setConfirm(true)}>
          {t("screen.settings.reset")}
        </button>
      </Section>
      <AppSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("screen.settings.resetTitle")}
        variant="modal"
      >
        <p class="tt-body">{t("screen.settings.resetBody")}</p>
        <div class="tt-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirm(false);
              void services.resetProgress();
            }}
          >
            {t("screen.settings.resetYes")}
          </Button>
        </div>
      </AppSheet>
    </main>
  );
}
