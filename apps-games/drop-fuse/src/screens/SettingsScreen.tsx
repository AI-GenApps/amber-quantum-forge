import { Button, Card, Screen, Sheet, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/env";
import { useSettings } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { ACCOUNT_ENTRY_ENABLED } from "../online/seam";
import type { SettingKey } from "../state/settings";
import { t } from "../strings";

export function SettingsScreen() {
  const { services, feedback } = useApp();
  const settings = useSettings();
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");

  const flip = (key: SettingKey) => (): void => {
    void services.settings.toggle(key).then(() => feedback.emit("button"));
  };
  const toggle = (key: SettingKey, label: string, hint?: string) => (
    <div class="df-setting">
      <Toggle label={label} checked={settings[key]} onChange={flip(key)} />
      {hint ? <p class="df-hint-line">{hint}</p> : null}
    </div>
  );

  return (
    <Screen name="settings" class="df-screen">
      <ScreenHeader title={t("settings.title")} />
      <div class="df-scroll">
        <Card title={t("settings.feedback")}>
          {toggle("sound", t("settings.sound"))}
          {toggle("haptics", t("settings.haptics"))}
        </Card>
        <Card title={t("settings.accessibility")}>
          {toggle("reducedMotion", t("settings.reducedMotion"), t("settings.motionHint"))}
          {toggle("highContrast", t("settings.highContrast"))}
          {toggle("colorBlind", t("settings.colorBlind"), t("settings.colorBlindHint"))}
        </Card>
        {ACCOUNT_ENTRY_ENABLED ? (
          <Card title={t("settings.account")}>
            <p class="df-body" data-testid="account-entry">
              {t("settings.accountMeta")}
            </p>
          </Card>
        ) : null}
        <Card title={t("settings.data")}>
          <Button variant="danger" fullWidth onClick={() => setConfirm(true)}>
            {t("settings.reset")}
          </Button>
          <p class="df-note" role="status">
            {note}
          </p>
        </Card>
      </div>
      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("settings.reset")}
        variant="modal"
      >
        <p class="df-body">{t("settings.resetConfirm")}</p>
        <div class="df-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirm(false);
              void services.resetProgress().then(() => setNote(t("settings.resetDone")));
            }}
          >
            {t("common.yes")}
          </Button>
        </div>
      </Sheet>
    </Screen>
  );
}
