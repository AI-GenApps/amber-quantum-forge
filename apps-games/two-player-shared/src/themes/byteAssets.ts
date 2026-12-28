export const assets = import.meta.glob<string>("../games/*/artwork/byte/*.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
