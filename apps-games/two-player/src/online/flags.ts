import type { Game } from "@repo/duo-protocol";
export function enabled(
  slug: string,
  flags: string | undefined = import.meta.env.VITE_DUO_GAMES,
): slug is Game {
  return Boolean(
    flags?.split(",").includes(slug) && ["tic-tac-toe", "palm-slap", "air-hockey"].includes(slug),
  );
}
