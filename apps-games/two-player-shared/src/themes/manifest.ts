import { type ThemeId, themes } from "./registry";
export function manifest(game: string, slots: string[], states: string[], sprites: string[]) {
  const entries = themes.map((theme) => {
    const base = "../games/" + game + "/artwork/" + theme + "/";
    return [
      theme,
      {
        cover: base + "cover.svg",
        art: sprites.map((key) => base + key + ".svg"),
        revision: 1,
        states: ["ready", "active", "pause", "result", ...states],
        slots,
        library: "studio-v1",
        approval: null,
      },
    ] as const;
  });
  return {
    game,
    entries: Object.fromEntries(entries) as Record<ThemeId, (typeof entries)[number][1]>,
  };
}
