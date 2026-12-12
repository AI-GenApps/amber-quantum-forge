import { Capacitor, registerPlugin } from "@capacitor/core";
import type { AppThemeId } from "../theme/appThemes";

export const APP_ICON_IDS = ["studio", "royal", "paper", "original", "tournament"] as const;
export type AppIconId = (typeof APP_ICON_IDS)[number];

export interface AppIconResult {
  readonly supported: boolean;
  readonly icon: AppIconId;
}

export interface ChessAppIconPlugin {
  getIcon(): Promise<{ readonly supported: boolean; readonly icon: string }>;
  setIcon(options: {
    readonly icon: AppIconId;
  }): Promise<{ readonly supported: boolean; readonly icon: string }>;
}

export interface AppIconApi {
  isAvailable(): boolean;
  getIcon(): Promise<AppIconResult>;
  setIcon(options: { readonly icon: AppIconId }): Promise<AppIconResult>;
}

export const isAppIconId = (value: unknown): value is AppIconId =>
  typeof value === "string" && APP_ICON_IDS.some((icon) => icon === value);

export const iconForAppTheme = (theme: AppThemeId): AppIconId => {
  switch (theme) {
    case "midnight":
      return "studio";
    case "shatranj":
      return "royal";
    case "paper":
      return "paper";
    case "tournament-hall":
      return "tournament";
  }
};

export const createAppIconApi = (
  getPlatform: () => string,
  plugin: ChessAppIconPlugin,
): AppIconApi => {
  const available = (): boolean => getPlatform() === "ios";
  const read = (result: { readonly supported: boolean; readonly icon: string }): AppIconResult => ({
    supported: result.supported,
    icon: isAppIconId(result.icon) ? result.icon : "original",
  });
  return {
    isAvailable: available,
    async getIcon() {
      if (!available()) return { supported: false, icon: "original" };
      return read(await plugin.getIcon());
    },
    async setIcon(options) {
      if (!available()) return { supported: false, icon: "original" };
      return read(await plugin.setIcon(options));
    },
  };
};

const plugin = registerPlugin<ChessAppIconPlugin>("ChessAppIcon");

export const appIconApi = createAppIconApi(() => Capacitor.getPlatform(), plugin);
