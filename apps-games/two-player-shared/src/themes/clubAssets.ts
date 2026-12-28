export const assets = import.meta.glob<string>("../games/*/artwork/club/*.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
