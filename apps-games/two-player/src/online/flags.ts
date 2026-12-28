import type { Game } from "@repo/duo-protocol";
import { pilots } from "@repo/duo-protocol/games";
export function enabled(
  slug: string,
  flags: string | undefined = import.meta.env.VITE_DUO_GAMES,
): slug is Game {
  return Boolean(flags?.split(",").includes(slug) && pilots.some((game) => game === slug));
}
