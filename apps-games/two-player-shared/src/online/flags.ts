import type { Game } from "@repo/duo-protocol";
import { pairGames } from "@repo/duo-protocol/games";
export function enabled(
  slug: string,
  flags: string | undefined = import.meta.env.VITE_DUO_GAMES,
): slug is Game {
  if (!flags) return false;
  if (!pairGames.some((game) => game === slug)) return false;
  return flags.trim() === "*" || flags.split(",").includes(slug);
}
