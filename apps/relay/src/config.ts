/// Relay configuration from the environment. Fails fast with every problem listed, so a bad
/// deploy never starts half configured.

export interface RelayConfig {
  port: number;
  instanceId: string;
  /** Direct (non-pooled) Postgres URL: LISTEN and advisory locks do not work through a pooler. */
  databaseUrl: string;
  /** API origin the scheduler calls back, e.g. `https://api.example.com`. */
  apiBaseUrl: string;
  hmacSecret: string;
  tokenSecret: string;
  version: string;
  maxSockets: number;
  maxSocketsPerRoom: number;
  schedulerConcurrency: number;
}

const MIN_SECRET_LENGTH = 32;

function intFrom(
  env: Record<string, string | undefined>,
  name: string,
  fallback: number,
  problems: string[],
): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    problems.push(`${name} must be a positive integer`);
    return fallback;
  }
  return value;
}

function requiredString(
  env: Record<string, string | undefined>,
  name: string,
  problems: string[],
): string {
  const value = env[name]?.trim();
  if (!value) {
    problems.push(`${name} is required`);
    return "";
  }
  return value;
}

function secret(env: Record<string, string | undefined>, name: string, problems: string[]): string {
  const value = requiredString(env, name, problems);
  if (value && value.length < MIN_SECRET_LENGTH) {
    problems.push(`${name} must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  return value;
}

export function readRelayConfig(
  env: Record<string, string | undefined> = process.env,
): RelayConfig {
  const problems: string[] = [];
  const databaseUrl = requiredString(env, "DATABASE_URL", problems);
  const apiBaseUrl = requiredString(env, "MATCH_API_BASE_URL", problems);
  if (apiBaseUrl) {
    try {
      const url = new URL(apiBaseUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("protocol");
    } catch {
      problems.push("MATCH_API_BASE_URL must be an http(s) URL");
    }
  }
  const hmacSecret = secret(env, "MATCH_RELAY_HMAC_SECRET", problems);
  const tokenSecret = secret(env, "MATCH_RELAY_TOKEN_SECRET", problems);
  const config: RelayConfig = {
    port: intFrom(env, "PORT", 8080, problems),
    instanceId: env.RELAY_INSTANCE_ID?.trim() || `relay-${crypto.randomUUID().slice(0, 8)}`,
    databaseUrl,
    apiBaseUrl,
    hmacSecret,
    tokenSecret,
    version: env.RELAY_VERSION?.trim() || "dev",
    maxSockets: intFrom(env, "RELAY_MAX_SOCKETS", 5_000, problems),
    maxSocketsPerRoom: intFrom(env, "RELAY_MAX_SOCKETS_PER_ROOM", 16, problems),
    schedulerConcurrency: intFrom(env, "RELAY_ADVANCE_CONCURRENCY", 16, problems),
  };
  if (problems.length > 0) {
    throw new Error(`Invalid relay configuration: ${problems.join("; ")}`);
  }
  return config;
}
