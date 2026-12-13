import { Button, Card, Modal, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { Page } from "../components/Page";
import { useToastApi } from "../components/toast";
import { ACCOUNT_ENTRY_ENABLED } from "../features";
import type { AppSettings } from "../settings/settings";
import { useSignal } from "../state/signal";
import { t } from "../strings";

type SwitchKey =
  | "sound"
  | "haptics"
  | "reducedMotion"
  | "highContrast"
  | "colorBlind"
  | "directionPad";

const SWITCHES: ReadonlyArray<{ key: SwitchKey; label: string; hint?: string }> = [
  { key: "sound", label: t("settings.sound") },
  { key: "haptics", label: t("settings.haptics") },
  {
    key: "reducedMotion",
    label: t("settings.reducedMotion"),
    hint: t("settings.hint.reducedMotion"),
  },
  { key: "highContrast", label: t("settings.highContrast") },
  { key: "colorBlind", label: t("settings.colorBlind"), hint: t("settings.hint.colorBlind") },
  { key: "directionPad", label: t("settings.directionPad") },
];

export function SettingsScreen() {
  const { settings, profile, router, announcer } = useApp();
  const values: AppSettings = useSignal(settings.signal);
  const [confirm, setConfirm] = useState(false);
  const toast = useToastApi();
  const reset = (): void => {
    setConfirm(false);
    void profile.reset().then(() => {
      announcer.say(t("settings.resetDone"));
      toast(t("settings.resetDone"));
    });
  };
  return (
    <Page name="settings" title={t("settings.title")}>
      <Card>
        <ul class="hh-list">
          {SWITCHES.map(({ key, label, hint }) => (
            <li key={key}>
              <Toggle
                label={label}
                checked={values[key]}
                onChange={() => void settings.toggle(key)}
              />
              {hint ? <p class="hh-hint">{hint}</p> : null}
            </li>
          ))}
        </ul>
      </Card>
      {ACCOUNT_ENTRY_ENABLED ? (
        <Button variant="secondary" fullWidth onClick={() => router.push("settings")}>
          {t("settings.account")}
        </Button>
      ) : null}
      <div class="hh-grid2">
        <Button variant="secondary" onClick={() => router.push("howto")}>
          {t("home.howTo")}
        </Button>
        <Button variant="secondary" onClick={() => router.push("credits")}>
          {t("home.credits")}
        </Button>
      </div>
      <Button variant="danger" fullWidth onClick={() => setConfirm(true)}>
        {t("settings.reset")}
      </Button>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("settings.resetTitle")}>
        <p class="hh-body">{t("settings.resetBody")}</p>
        <div class="hh-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="danger" onClick={reset}>
            {t("settings.resetConfirm")}
          </Button>
        </div>
      </Modal>
    </Page>
  );
}
