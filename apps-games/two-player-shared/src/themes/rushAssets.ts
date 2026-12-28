export const assets = import.meta.glob<string>("../games/*/artwork/rush/*.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
