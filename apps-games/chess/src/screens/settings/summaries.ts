import { BOARD_THEMES, PIECE_SETS } from "../../board/cosmetics";
import type { SocialProvider } from "../../online/account";
import { savedWithLabel } from "../../online/screens/savedWith";
import type { AccountKind } from "../../online/wire";
import type { SaveSettings } from "../../save/types";
import { t } from "../../strings";
import { appThemeOf } from "../../theme/appThemes";

const nameOf = (items: ReadonlyArray<{ readonly id: string; readonly name: string }>, id: string) =>
  items.find((item) => item.id === id)?.name ?? id;

export const appearanceSummary = (settings: SaveSettings, iconsAvailable: boolean): string => {
  const design = t(settings.appDesign === "studio" ? "design.studio" : "design.classic");
  const theme = appThemeOf(settings.appTheme).name;
  return t(
    iconsAvailable && settings.matchAppTheme
      ? "settings.sum.appearanceIcon"
      : "settings.sum.appearance",
    { design, theme },
  );
};

export const boardSummary = (settings: SaveSettings): string =>
  t("settings.sum.board", {
    board: nameOf(BOARD_THEMES, settings.boardTheme),
    pieces: nameOf(PIECE_SETS, settings.pieceSet),
  });

export const soundSummary = (settings: SaveSettings): string =>
  [
    t(settings.sound ? "settings.sum.soundOn" : "settings.sum.soundOff"),
    t(settings.haptics ? "settings.sum.hapticsOn" : "settings.sum.hapticsOff"),
    ...(settings.reducedMotion ? [t("settings.reducedMotion")] : []),
    ...(settings.highContrast ? [t("settings.highContrast")] : []),
  ].join(" · ");

/** Reads only what is stored on the device (kind, logins and username), so the Settings list never waits on the network. */
export const profileSummary = (
  kind: AccountKind | null,
  username: string | null = null,
  providers: readonly SocialProvider[] = [],
): string => {
  const how = savedWithLabel(kind, providers) ?? t("settings.sum.guest");
  return kind !== null && username !== null ? `${username} · ${how}` : how;
};
