export const APP_DESIGN_IDS = ["classic", "studio"] as const;

export type AppDesign = (typeof APP_DESIGN_IDS)[number];

export const isAppDesign = (value: unknown): value is AppDesign =>
  APP_DESIGN_IDS.some((id) => id === value);
