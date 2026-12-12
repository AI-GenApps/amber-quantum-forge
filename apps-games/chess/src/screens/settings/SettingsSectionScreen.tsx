import { Screen } from "@web-games/kit";
import type { SettingsSection } from "../../app/routes";
import { Backdrop } from "../../components/Backdrop";
import { ScreenHeader } from "../../components/ScreenHeader";
import { AppearanceSection } from "./AppearanceSection";
import { BoardSection } from "./BoardSection";
import { HelpSection } from "./HelpSection";
import { ProfileSection } from "./ProfileSection";
import { SoundSection } from "./SoundSection";
import { sectionTitle } from "./sections";

const BODIES = {
  appearance: AppearanceSection,
  board: BoardSection,
  sound: SoundSection,
  profile: ProfileSection,
  help: HelpSection,
} as const satisfies Record<SettingsSection, () => preact.JSX.Element>;

/** One page of grouped settings, opened from the Settings list; back returns to the list. */
export function SettingsSectionScreen({ section }: { readonly section: SettingsSection }) {
  const Body = BODIES[section];
  return (
    <Screen name="settingsSection" class="ch-screen ch-settings">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader title={sectionTitle(section)} />
      <div class="ch-settings-page" data-settings-section={section}>
        <Body />
      </div>
    </Screen>
  );
}
