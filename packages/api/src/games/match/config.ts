import { RELAY_SUBPROTOCOL } from "@repo/match-core";

/// Environment for the match service. Relay is off unless `MATCH_RELAY_URL` is set, in which case
/// every game keeps today's behaviour (cron and lazy updates only).

export interface MatchConfig {
  /** Base URL the API publishes frames to. Unset: relay off. */
  relayUrl: string | undefined;
  /** HMAC secret for API-to-relay publish and relay-to-API advance. */
  hmacSecret: string | undefined;
  /** HS256 secret for relay tokens. */
  tokenSecret: string | undefined;
  /** `wss://` URL clients connect to, returned with the relay token. */
  publicWsUrl: string | undefined;
  cronSecret: string | undefined;
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function readMatchConfig(
  env: Record<string, string | undefined> = process.env,
): MatchConfig {
  return {
    relayUrl: nonEmpty(env.MATCH_RELAY_URL),
    hmacSecret: nonEmpty(env.MATCH_RELAY_HMAC_SECRET),
    tokenSecret: nonEmpty(env.MATCH_RELAY_TOKEN_SECRET),
    publicWsUrl: nonEmpty(env.MATCH_RELAY_PUBLIC_WS_URL),
    cronSecret: nonEmpty(env.CRON_SECRET),
  };
}

function isRelayEnabled(config: MatchConfig): boolean {
  return config.relayUrl !== undefined;
}

/** What a client needs to open a relay socket, once a relay token is issued. */
export interface RelayDiscovery {
  /** `wss://` URL of the relay's WebSocket endpoint. */
  wsUrl: string;
  /** Sub-protocol to offer (the token rides in a second `bearer.<token>` entry). */
  protocol: typeof RELAY_SUBPROTOCOL;
}

/**
 * The relay as clients may use it, or `null` while it is off or not fully configured. Everything
 * the relay needs must be set: publishing (URL and HMAC secret), tokens (token secret) and the
 * public address. A half-configured relay would hand out tokens for a socket that never gets frames.
 */
export function relayDiscovery(config: MatchConfig): RelayDiscovery | null {
  if (!isRelayEnabled(config) || !config.hmacSecret || !config.tokenSecret || !config.publicWsUrl) {
    return null;
  }
  return { wsUrl: config.publicWsUrl, protocol: RELAY_SUBPROTOCOL };
}
