export const assets = import.meta.glob<string>("../games/*/artwork/puff/*.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
