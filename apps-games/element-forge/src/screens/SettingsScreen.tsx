import { Card, Screen, Toggle } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useViewSettings } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { AccountEntry } from "../online/AccountEntry";
import type { ViewSettings } from "../state/settings";
import { t } from "../strings";

type Key = keyof ViewSettings;

const TOGGLES: readonly { readonly key: Key; readonly label: Parameters<typeof t>[0] }[] = [
  { key: "sound", label: "settings.sound" },
  { key: "haptics", label: "settings.haptics" },
  { key: "reducedMotion", label: "settings.reducedMotion" },
  { key: "highContrast", label: "settings.highContrast" },
  { key: "colorBlind", label: "settings.colorBlind" },
];

export function SettingsScreen() {
  const { settings, router, feedback, online } = useApp();
  const view = useViewSettings();

  const change = async (key: Key, value: boolean): Promise<void> => {
    const next = await settings.set({ [key]: value });
    feedback.syncSettings(next);
  };

  return (
    <Screen name="settings">
      <div class="ef-col">
        <ScreenHeader title={t("settings.title")} />
        <Card>
          {TOGGLES.map(({ key, label }) => (
            <Toggle
              key={key}
              label={t(label as "settings.sound")}
              checked={view[key]}
              onChange={(value) => void change(key, value)}
            />
          ))}
          <p class="ef-note">{t("settings.colorBlindHint")}</p>
        </Card>
        {online?.configured ? (
          <Card title={t("settings.account")}>
            <AccountEntry online={online} />
          </Card>
        ) : null}
        <Card title={t("settings.help")}>
          <div class="ef-menu">
            <button type="button" class="ef-entry" onClick={() => router.push("howto")}>
              <span class="ef-entry__main">
                <span class="ef-entry__title">{t("home.howto")}</span>
              </span>
            </button>
            <button type="button" class="ef-entry" onClick={() => router.push("credits")}>
              <span class="ef-entry__main">
                <span class="ef-entry__title">{t("home.credits")}</span>
              </span>
            </button>
          </div>
        </Card>
      </div>
    </Screen>
  );
}
