/// Registers Ludo with the shared match service so the relay timer and the deadline cron sweep
/// can advance Ludo deadlines (`createLudoMatchAdapter`). Called when the configured Ludo cron
/// routes are built, which `packages/api/src/index.ts` does once at startup.
import { type AdvanceRegistry, defaultAdvanceRegistry } from "../match/advance-registry";
import { LUDO_GAME_ID } from "./deadlines";
import { resolveMatchViewPublisher } from "./dependencies";
import { createLudoMatchAdapter } from "./match-adapter";
import { configuredLudoEconomyStore, configuredLudoStore } from "./routes";

/** Registers the configured Ludo adapter once; a second call is a no-op. */
export function registerConfiguredLudoMatchAdapter(
  registry: AdvanceRegistry = defaultAdvanceRegistry,
): void {
  if (registry.get(LUDO_GAME_ID)) return;
  registry.register(
    createLudoMatchAdapter({
      store: configuredLudoStore(),
      dependencies: {
        matchViewPublisher: resolveMatchViewPublisher(),
        economyStore: configuredLudoEconomyStore(),
      },
    }),
  );
}
