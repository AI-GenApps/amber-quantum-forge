import type { SettingsSection } from "../../app/routes";
import type { IconName } from "../../components/icons";
import { t } from "../../strings";

const TITLES = {
  appearance: "settings.section.appearance",
  board: "settings.section.board",
  sound: "settings.section.sound",
  profile: "settings.section.profile",
  help: "settings.section.help",
} as const satisfies Record<SettingsSection, string>;

export const SECTION_ICONS = {
  appearance: "palette",
  board: "board",
  sound: "sound",
  profile: "people",
  help: "info",
} as const satisfies Record<SettingsSection, IconName>;

export const sectionTitle = (section: SettingsSection): string => t(TITLES[section]);
