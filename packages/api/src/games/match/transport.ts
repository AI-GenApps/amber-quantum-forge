import {
  type MatchTransport,
  type PublishRequest,
  RELAY_PUBLISH_PATH,
  type RelayPublishFrame,
  signatureHeaders,
  signRequest,
} from "@repo/match-core";
import { type MatchConfig, readMatchConfig } from "./config";

/// Transports hand a frame to connected clients after a command committed. They are
/// fire-and-forget: a failure is logged and swallowed, never thrown, so a relay outage cannot
/// fail a game command.

/** Drops every frame. Used when the relay is off. */
export class NullTransport implements MatchTransport {
  async publish(_frame: RelayPublishFrame): Promise<void> {}
}

/** Publishes to many transports at once; one failing does not affect the others. */
export class FanoutTransport implements MatchTransport {
  constructor(private readonly transports: readonly MatchTransport[]) {}

  async publish(frame: RelayPublishFrame): Promise<void> {
    const results = await Promise.allSettled(this.transports.map((t) => t.publish(frame)));
    for (const result of results) {
      if (result.status === "rejected") logPublishFailure("fanout_member_threw", result.reason);
    }
  }
}

export interface RelayTransportOptions {
  /** Relay base URL, e.g. `https://relay.zyberstudio.com`. */
  baseUrl: string;
  hmacSecret: string;
  /** Per-publish budget in ms. Default 2000. */
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
}

const RELAY_PUBLISH_TIMEOUT_MS = 2_000;

function logPublishFailure(reason: string, error?: unknown): void {
  console.error(
    JSON.stringify({
      event: "match_relay_publish_failed",
      reason,
      name: error instanceof Error ? error.name : error === undefined ? undefined : typeof error,
      message:
        error === undefined
          ? undefined
          : (error instanceof Error ? error.message : String(error)).slice(0, 300),
    }),
  );
}

/** POSTs signed frames to the relay's `/v1/publish`. */
export class RelayTransport implements MatchTransport {
  private readonly endpoint: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly nowMs: () => number;

  constructor(private readonly options: RelayTransportOptions) {
    this.endpoint = new URL(RELAY_PUBLISH_PATH, options.baseUrl).toString();
    this.timeoutMs = options.timeoutMs ?? RELAY_PUBLISH_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.nowMs = options.nowMs ?? Date.now;
  }

  async publish(frame: RelayPublishFrame): Promise<void> {
    try {
      const request: PublishRequest = {
        gameId: frame.gameId,
        matchId: frame.matchId,
        payload: frame.payload,
      };
      const body = JSON.stringify(request);
      const signature = await signRequest(this.options.hmacSecret, body, { nowMs: this.nowMs() });
      const response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", ...signatureHeaders(signature) },
        body,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!response.ok) logPublishFailure(`status_${response.status}`);
    } catch (error) {
      logPublishFailure("request_failed", error);
    }
  }
}

/**
 * The transport for this deployment: a `RelayTransport` when `MATCH_RELAY_URL` is set, otherwise a
 * `NullTransport`. A relay URL without its HMAC secret is a misconfiguration: it logs once and
 * degrades to no relay rather than publishing unsigned frames.
 */
export function resolveMatchTransport(config: MatchConfig): MatchTransport {
  if (!config.relayUrl) return new NullTransport();
  if (!config.hmacSecret) {
    console.error(
      JSON.stringify({
        event: "match_relay_misconfigured",
        reason:
          "MATCH_RELAY_URL is set but MATCH_RELAY_HMAC_SECRET is not; relay publishing is off",
      }),
    );
    return new NullTransport();
  }
  return new RelayTransport({ baseUrl: config.relayUrl, hmacSecret: config.hmacSecret });
}

let shared: MatchTransport | undefined;

/**
 * The process-wide transport the games publish through, resolved once from the environment on first
 * use: a `RelayTransport` when the relay is configured, otherwise a `NullTransport`. Games compare
 * it with `NullTransport` to skip building frames when the relay is off.
 */
export function sharedMatchTransport(): MatchTransport {
  shared ??= resolveMatchTransport(readMatchConfig());
  return shared;
}
