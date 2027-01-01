import type { Game, Snapshot } from "@repo/duo-protocol";
import { CATALOG, findGame, type GameModule, loadGame } from "../catalog";
import { fill } from "../i18n";
import { seatText } from "../shell/messages/seats";
import { seatName } from "../shell/seats";

const cache = new Map<Game, GameModule>();
export function cachedGame(slug: Game | null): GameModule | undefined {
  return slug ? cache.get(slug) : undefined;
}
export function preloadGame(slug: Game | null): Promise<GameModule | undefined> {
  if (!slug) return Promise.resolve(undefined);
  const existing = cache.get(slug);
  if (existing) return Promise.resolve(existing);
  const entry = findGame(CATALOG, slug);
  if (!entry) return Promise.resolve(undefined);
  return loadGame(entry).then((mod) => {
    cache.set(slug, mod);
    return mod;
  });
}
export function formatResult(state: Pick<Snapshot, "winner" | "scores">) {
  const label =
    state.winner === "draw"
      ? seatText.draw
      : fill(seatText.wins, { name: seatName(state.winner === "p1" ? "p1" : "p2") });
  return `${label} · ${state.scores.p1}–${state.scores.p2}`;
}
