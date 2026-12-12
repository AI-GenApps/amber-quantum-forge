import { Screen } from "@web-games/kit";
import { useApp } from "../../app/AppContext";
import { useSave } from "../../app/hooks";
import type { SettingsSection } from "../../app/routes";
import { Backdrop } from "../../components/Backdrop";
import { ScreenHeader } from "../../components/ScreenHeader";
import { t } from "../../strings";
import { ResetProgress } from "./ResetProgress";
import { SettingsRow } from "./SettingsRow";
import { SECTION_ICONS, sectionTitle } from "./sections";
import { appearanceSummary, boardSummary, profileSummary, soundSummary } from "./summaries";
import { useAccountKind } from "./useAccountKind";

export function SettingsScreen() {
  const { router, online, appIcons } = useApp();
  const { settings } = useSave();
  const { kind, username, providers } = useAccountKind();
  const summaries: Record<SettingsSection, string> = {
    appearance: appearanceSummary(settings, appIcons.isAvailable()),
    board: boardSummary(settings),
    sound: soundSummary(settings),
    profile: profileSummary(kind, username, providers),
    help: t("settings.sum.help"),
  };
  const sections: readonly SettingsSection[] = online.configured
    ? ["appearance", "board", "sound", "profile", "help"]
    : ["appearance", "board", "sound", "help"];
  return (
    <Screen name="settings" class="ch-screen ch-settings">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader title={t("settings.title")} />
      <div class="ch-settings-list">
        {sections.map((section) => (
          <SettingsRow
            key={section}
            id={section}
            icon={SECTION_ICONS[section]}
            title={sectionTitle(section)}
            summary={summaries[section]}
            onOpen={() => router.push("settingsSection", { section })}
          />
        ))}
      </div>
      <ResetProgress />
    </Screen>
  );
}
