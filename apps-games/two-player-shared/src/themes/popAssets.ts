export const assets = import.meta.glob<string>("../games/*/artwork/pop/*.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
