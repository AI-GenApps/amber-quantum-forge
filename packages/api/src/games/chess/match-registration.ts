/// Registers chess with the shared match service so the relay timer and the deadline cron sweep
/// can advance chess deadlines (`createChessMatchAdapter`). Called when the configured chess cron
/// routes are built, which `packages/api/src/index.ts` does once at startup.
import { type AdvanceRegistry, defaultAdvanceRegistry } from "../match/advance-registry";
import { CHESS_GAME_ID } from "./deadlines";
import { createChessMatchAdapter } from "./match-adapter";
import { configuredChessService } from "./routes";

/** Registers the configured chess adapter once; a second call is a no-op. */
export function registerConfiguredChessMatchAdapter(
  registry: AdvanceRegistry = defaultAdvanceRegistry,
): void {
  if (registry.get(CHESS_GAME_ID)) return;
  registry.register(createChessMatchAdapter(configuredChessService()));
}
