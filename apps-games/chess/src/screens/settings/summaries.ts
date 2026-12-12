import { BOARD_THEMES, PIECE_SETS } from "../../board/cosmetics";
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

/** Reads only what is stored on the device (kind and username), so the Settings list never waits on the network. */
export const profileSummary = (
  kind: AccountKind | null,
  username: string | null = null,
): string => {
  const how =
    kind === "apple" || kind === "google"
      ? t("account.savedWith", {
          provider: t(kind === "apple" ? "account.provider.apple" : "account.provider.google"),
        })
      : t(kind === "other" ? "account.savedOther" : "settings.sum.guest");
  return kind !== null && username !== null ? `${username} · ${how}` : how;
};
