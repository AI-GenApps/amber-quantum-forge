import type { MatchTelemetry, NonceStore } from "@repo/match-core";
import type { AdvanceRegistry } from "./advance-registry";
import type { MatchConfig } from "./config";
import type { DeadlineStore } from "./deadline-store";
import type { MatchMaintenance } from "./maintenance";

/** The authenticated caller of a player-facing match route. */
export interface MatchCaller {
  /** Firebase uid carried by the API access token. */
  subject: string;
}

export interface MatchRouteDependencies {
  registry: AdvanceRegistry;
  deadlines: DeadlineStore;
  telemetry: MatchTelemetry<never>;
  maintenance: MatchMaintenance;
  /** Shared across instances in production (`DrizzleNonceStore`). */
  nonces: NonceStore;
  config: MatchConfig;
  /** Resolves a `Bearer` API token to the caller, or `null`. */
  authenticate: (authorization: string | undefined) => Promise<MatchCaller | null>;
  nowMs?: () => number;
  /** Requests per minute the advance endpoint accepts per instance. Default 1200. */
  advanceRateLimitPerMinute?: number;
}

/** Constant-time string equality for bearer secrets. */
export function secretsEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}
