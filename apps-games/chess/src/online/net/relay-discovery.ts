import type { FetchLike } from "./http";

/**
 * Where the relay is and whether this client may use it. Both come from the API's public config
 * (`GET /api/config/app-metadata`): `match_relay.wsUrl` appears while the server has the relay
 * fully configured, and the feature flag `chessRealtimeRelay` (a boolean, like every entry of
 * `feature_flags`) turns the web client's use of it on. Without both, chess keeps its Vercel
 * socket and HTTP polling.
 */
export interface RelayDiscovery {
  /** Whether chess should try the relay first. */
  enabled(): Promise<boolean>;
}

const RELAY_FLAG = "chessRealtimeRelay";
const CONFIG_PATH = "/api/config/app-metadata";
/** How long an answer is trusted before the config is read again (flipping the flag takes effect then). */
export const POSITIVE_TTL_MS = 5 * 60_000;
/** A failed read is retried sooner, but not on every match open. */
export const NEGATIVE_TTL_MS = 30_000;
const TIMEOUT_MS = 4000;

export interface DiscoveryDeps {
  readonly base: string;
  readonly fetch: FetchLike;
  /** Monotonic ms. */
  readonly now: () => number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** True when the config names a relay socket address and sets the flag. */
export const relayEnabledIn = (config: unknown): boolean => {
  if (!isRecord(config)) return false;
  const flags = config.feature_flags;
  const relay = config.match_relay;
  if (!isRecord(flags) || flags[RELAY_FLAG] !== true) return false;
  return isRecord(relay) && typeof relay.wsUrl === "string" && /^wss?:\/\//.test(relay.wsUrl);
};

export const createRelayDiscovery = (deps: DiscoveryDeps): RelayDiscovery => {
  let answer: { enabled: boolean; until: number } | null = null;
  let inflight: Promise<boolean> | null = null;

  const read = async (): Promise<boolean> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await deps.fetch(`${deps.base}${CONFIG_PATH}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`config ${response.status}`);
      const enabled = relayEnabledIn(await response.json());
      answer = { enabled, until: deps.now() + POSITIVE_TTL_MS };
      return enabled;
    } catch {
      answer = { enabled: false, until: deps.now() + NEGATIVE_TTL_MS };
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    enabled() {
      if (answer !== null && deps.now() < answer.until) return Promise.resolve(answer.enabled);
      inflight ??= read().finally(() => {
        inflight = null;
      });
      return inflight;
    },
  };
};
