export const themes = ["pop", "rush", "club", "puff", "byte"] as const;
export type ThemeId = (typeof themes)[number];
export function themeId(value: unknown): ThemeId {
  return themes.find((id) => id === value) ?? "pop";
}
