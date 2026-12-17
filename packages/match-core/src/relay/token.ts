import type { GameId } from "../types";
import { RELAY_TOKEN_TTL_SECONDS } from "./constants";
import { base64UrlDecode, base64UrlEncode, utf8, utf8Decode } from "./encoding";
import { hmacSign, hmacVerify } from "./hmac";

/// HS256 relay token, issued by the API after a normal auth and seat check and
/// presented by the client in the `bearer.<token>` sub-protocol.

export interface RelayTokenClaims {
  /** Opaque per-match subject id. Never a Firebase uid. */
  sub: string;
  gameId: GameId;
  matchId: string;
  /** Seat the holder occupies. Absent for spectators. */
  seat?: number;
}

export interface RelayTokenOptions {
  nowMs?: number;
  ttlSeconds?: number;
}

export type RelayTokenFailure =
  | "malformed"
  | "unsupported_algorithm"
  | "bad_signature"
  | "bad_claims"
  | "expired"
  | "not_yet_valid"
  | "wrong_match";

export type RelayTokenResult =
  | { ok: true; claims: RelayTokenClaims; issuedAtSeconds: number; expiresAtSeconds: number }
  | { ok: false; reason: RelayTokenFailure };

const HEADER = base64UrlEncode(utf8(JSON.stringify({ alg: "HS256", typ: "JWT" })));

/** Tolerated clock drift when checking `iat`. */
const IAT_LEEWAY_SECONDS = 5;

export async function signRelayToken(
  secret: string,
  claims: RelayTokenClaims,
  options: RelayTokenOptions = {},
): Promise<string> {
  const nowSeconds = Math.floor((options.nowMs ?? Date.now()) / 1000);
  const ttl = options.ttlSeconds ?? RELAY_TOKEN_TTL_SECONDS;
  if (!Number.isFinite(ttl) || ttl <= 0) throw new RangeError("ttlSeconds must be positive");
  const payload: Record<string, unknown> = {
    sub: claims.sub,
    gameId: claims.gameId,
    matchId: claims.matchId,
    iat: nowSeconds,
    exp: nowSeconds + Math.floor(ttl),
  };
  if (claims.seat !== undefined) payload.seat = claims.seat;
  const body = base64UrlEncode(utf8(JSON.stringify(payload)));
  const signingInput = `${HEADER}.${body}`;
  const signature = base64UrlEncode(await hmacSign(secret, signingInput));
  return `${signingInput}.${signature}`;
}

function decodeJson(segment: string): Record<string, unknown> | null {
  const bytes = base64UrlDecode(segment);
  const text = bytes ? utf8Decode(bytes) : null;
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/**
 * Verifies signature, algorithm, expiry and claim shape. Pass `expected` to
 * also pin the token to one room, so a token for match A cannot join match B.
 */
export async function verifyRelayToken(
  secret: string,
  token: string,
  options: RelayTokenOptions & { expected?: { gameId: GameId; matchId: string } } = {},
): Promise<RelayTokenResult> {
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed" };
  const [headerSegment, bodySegment, signatureSegment] = parts as [string, string, string];
  const header = decodeJson(headerSegment);
  if (!header) return { ok: false, reason: "malformed" };
  // Pin the algorithm: never trust the token to pick (blocks `alg: none` and key confusion).
  if (header.alg !== "HS256") return { ok: false, reason: "unsupported_algorithm" };
  const signature = base64UrlDecode(signatureSegment);
  if (!signature) return { ok: false, reason: "malformed" };
  const valid = await hmacVerify(secret, `${headerSegment}.${bodySegment}`, signature);
  if (!valid) return { ok: false, reason: "bad_signature" };

  const body = decodeJson(bodySegment);
  if (!body) return { ok: false, reason: "malformed" };
  const { sub, gameId, matchId, seat, iat, exp } = body;
  if (
    !isNonEmptyString(sub) ||
    !isNonEmptyString(gameId) ||
    !isNonEmptyString(matchId) ||
    !isSeconds(iat) ||
    !isSeconds(exp) ||
    (seat !== undefined && !isSeconds(seat))
  ) {
    return { ok: false, reason: "bad_claims" };
  }
  const nowSeconds = Math.floor((options.nowMs ?? Date.now()) / 1000);
  if (nowSeconds >= exp) return { ok: false, reason: "expired" };
  if (iat > nowSeconds + IAT_LEEWAY_SECONDS) return { ok: false, reason: "not_yet_valid" };
  const expected = options.expected;
  if (expected && (expected.gameId !== gameId || expected.matchId !== matchId)) {
    return { ok: false, reason: "wrong_match" };
  }
  const claims: RelayTokenClaims = { sub, gameId, matchId };
  if (seat !== undefined) claims.seat = seat;
  return { ok: true, claims, issuedAtSeconds: iat, expiresAtSeconds: exp };
}
