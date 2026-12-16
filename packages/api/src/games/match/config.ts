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

export function isRelayEnabled(config: MatchConfig): boolean {
  return config.relayUrl !== undefined;
}
