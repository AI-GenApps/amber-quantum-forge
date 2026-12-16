import {
  type AdvanceRequest,
  type AdvanceResult,
  createNonceCache,
  type DeadlineKey,
  signatureHeaders,
  signRequest,
} from "@repo/match-core";
import { AdvanceRegistry, type MatchGameAdapter, type RelayAccess } from "./advance-registry";
import { readMatchConfig } from "./config";
import type { MatchMaintenance } from "./maintenance";
import { MemoryMatchScheduler } from "./memory-scheduler";
import { MemoryMatchTelemetry } from "./memory-telemetry";
import type { MatchRouteDependencies } from "./route-context";
import { createMatchRoutes } from "./routes";

/// Shared setup for the route tests: memory adapters, a fixed clock and a signing helper.

export const HMAC_SECRET = "test-hmac-secret-0123456789";
export const TOKEN_SECRET = "test-token-secret-0123456789";
export const CRON_SECRET = "test-cron-secret";
export const NOW = Date.parse("2026-12-16T12:00:00.000Z");

export interface RouteHarness {
  app: ReturnType<typeof createMatchRoutes>;
  registry: AdvanceRegistry;
  scheduler: MemoryMatchScheduler;
  telemetry: MemoryMatchTelemetry;
  maintenance: MatchMaintenance & { calls: Array<{ kind: string; before: Date }> };
  setNow(ms: number): void;
  signedAdvance(body: unknown, options?: { nowMs?: number; nonce?: string }): Promise<Request>;
}

export function harness(
  overrides: Partial<MatchRouteDependencies> & { env?: Record<string, string> } = {},
): RouteHarness {
  let now = NOW;
  const registry = overrides.registry ?? new AdvanceRegistry();
  const scheduler = new MemoryMatchScheduler();
  const telemetry = new MemoryMatchTelemetry();
  const calls: Array<{ kind: string; before: Date }> = [];
  const maintenance = {
    calls,
    async pruneTelemetry(before: Date) {
      calls.push({ kind: "telemetry", before });
      return 3;
    },
    async pruneNonces(before: Date) {
      calls.push({ kind: "nonces", before });
      return 2;
    },
  };
  const config = readMatchConfig({
    MATCH_RELAY_URL: "https://relay.example.test",
    MATCH_RELAY_HMAC_SECRET: HMAC_SECRET,
    MATCH_RELAY_TOKEN_SECRET: TOKEN_SECRET,
    MATCH_RELAY_PUBLIC_WS_URL: "wss://relay.example.test/v1/ws",
    CRON_SECRET,
    ...overrides.env,
  });
  const app = createMatchRoutes({
    registry,
    deadlines: scheduler,
    telemetry,
    maintenance,
    nonces: createNonceCache(),
    config,
    authenticate: async (authorization) =>
      authorization === "Bearer player-token" ? { subject: "uid-1" } : null,
    nowMs: () => now,
    ...overrides,
  });
  return {
    app,
    registry,
    scheduler,
    telemetry,
    maintenance,
    setNow(ms) {
      now = ms;
    },
    async signedAdvance(body, options = {}) {
      const raw = typeof body === "string" ? body : JSON.stringify(body);
      const signature = await signRequest(HMAC_SECRET, raw, {
        nowMs: options.nowMs ?? now,
        ...(options.nonce ? { nonce: options.nonce } : {}),
      });
      return new Request("http://localhost/internal/advance", {
        method: "POST",
        headers: { "content-type": "application/json", ...signatureHeaders(signature) },
        body: raw,
      });
    },
  };
}

export function advanceBody(overrides: Partial<AdvanceRequest> = {}): AdvanceRequest {
  return { gameId: "fake", kind: "match", subjectId: "m1", version: 1, ...overrides };
}

/** A game adapter that records calls and answers with a scripted outcome. */
export function fakeAdapter(
  gameId = "fake",
  behaviour: {
    outcome?: AdvanceResult | (() => AdvanceResult);
    throws?: Error;
    relayAccess?: RelayAccess | null;
  } = {},
): MatchGameAdapter & {
  calls: Array<{ ref: DeadlineKey & { version?: number }; nowIso: string }>;
} {
  const calls: Array<{ ref: DeadlineKey & { version?: number }; nowIso: string }> = [];
  return {
    gameId,
    calls,
    async advance(ref, nowIso) {
      calls.push({ ref, nowIso });
      if (behaviour.throws) throw behaviour.throws;
      const outcome = behaviour.outcome;
      return typeof outcome === "function" ? outcome() : (outcome ?? {});
    },
    async authorizeRelay() {
      return behaviour.relayAccess === undefined
        ? { sub: "seat-a", seat: 0 }
        : behaviour.relayAccess;
    },
  };
}
