import { useApp } from "../../app/AppContext";
import { useSave } from "../../app/hooks";
import { DesignPicker } from "../../design/DesignPicker";
import { AppIconPicker } from "../../native/AppIconPicker";
import { useAppIconSettings } from "../../native/useAppIconSettings";
import { t } from "../../strings";
import { ThemePicker } from "./SettingsPickers";

export function AppearanceSection() {
  const { services } = useApp();
  const { settings } = useSave();
  const appIconSettings = useAppIconSettings();
  return (
    <>
      <section class="ch-group" aria-label={t("design.group")}>
        <h2 class="ch-subtitle">{t("design.group")}</h2>
        <p class="ch-muted">{t("design.settingsCopy")}</p>
        <DesignPicker
          mode="settings"
          selected={settings.appDesign ?? "classic"}
          onPick={(id) => services.state.setAppDesign(id)}
        />
      </section>
      <section class="ch-group" aria-label={t("settings.appTheme")}>
        <h2 class="ch-subtitle">{t("settings.appTheme")}</h2>
        <ThemePicker
          selected={settings.appTheme}
          onPick={appIconSettings.pickTheme}
          disabled={appIconSettings.available && (appIconSettings.busy || appIconSettings.loading)}
        />
      </section>
      <AppIconPicker state={appIconSettings} matchAppTheme={settings.matchAppTheme} />
    </>
  );
}
