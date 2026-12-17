import type { SaveSchema } from "@web-games/kit";

export const FPS_CAPS = [30, 60] as const;
export type FpsCap = (typeof FPS_CAPS)[number];

export interface AppSettings {
  sound: boolean;
  haptics: boolean;
  /** Player override; the effective value is also true when the system asks for less motion. */
  reducedMotion: boolean;
  /** Frames drawn per second; the game logic always runs at 60 Hz. */
  fpsCap: FpsCap;
}

export const DEFAULT_SETTINGS: Readonly<AppSettings> = Object.freeze({
  sound: true,
  haptics: true,
  reducedMotion: false,
  fpsCap: 60,
});

export const SETTINGS_KEY = "duo-arcade.settings";

/** Keeps the known keys with the right types and fills the rest from the defaults. */
export const sanitizeSettings = (data: unknown): AppSettings | null => {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const input = data as Record<string, unknown>;
  const flag = (key: "sound" | "haptics" | "reducedMotion"): boolean =>
    typeof input[key] === "boolean" ? (input[key] as boolean) : DEFAULT_SETTINGS[key];
  return {
    sound: flag("sound"),
    haptics: flag("haptics"),
    reducedMotion: flag("reducedMotion"),
    fpsCap: input.fpsCap === 30 || input.fpsCap === 60 ? input.fpsCap : DEFAULT_SETTINGS.fpsCap,
  };
};

export const settingsSchema: SaveSchema<AppSettings> = {
  key: SETTINGS_KEY,
  version: 1,
  defaults: () => ({ ...DEFAULT_SETTINGS }),
  parse: sanitizeSettings,
};
