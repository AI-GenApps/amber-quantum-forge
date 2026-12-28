const sprites =
  import.meta.env.MODE === "staging" && import.meta.env.VITE_DUO_THEMES === "true"
    ? import.meta.glob<string>("../games/*/artwork/*/p[12].svg", {
        query: "?url&no-inline",
        import: "default",
        eager: true,
      })
    : {};
export function sprite(game: string, seat: string) {
  return sprites[
    "../games/" +
      game +
      "/artwork/" +
      document.documentElement.dataset.duoTheme +
      "/" +
      seat +
      ".svg"
  ];
}
