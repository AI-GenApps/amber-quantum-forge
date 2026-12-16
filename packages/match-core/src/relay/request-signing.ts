import {
  RELAY_NONCE_HEADER,
  RELAY_SIGNATURE_HEADER,
  RELAY_TIMESTAMP_HEADER,
  REQUEST_MAX_SKEW_MS,
} from "./constants";
import { hexDecode, hexEncode } from "./encoding";
import { hmacSign, hmacVerify } from "./hmac";

/// Server-to-server request signing for API-to-relay publish and relay-to-API
/// advance. The HMAC covers `timestamp.nonce.body`: the nonce is signed so it
/// cannot be swapped to dodge replay detection.

export interface RequestSignature {
  /** Epoch milliseconds, decimal string. */
  timestamp: string;
  nonce: string;
  /** Lowercase hex HMAC-SHA256. */
  signature: string;
}

/** Format `newNonce` produces; the only format `signRequest` and `verifyRequest` accept. */
const NONCE_PATTERN = /^[0-9a-f]{32}$/;

export interface SignRequestOptions {
  nowMs?: number;
  nonce?: string;
}

function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return hexEncode(bytes);
}

function signingString(timestamp: string, nonce: string, body: string): string {
  return `${timestamp}.${nonce}.${body}`;
}

export async function signRequest(
  secret: string,
  body: string,
  options: SignRequestOptions = {},
): Promise<RequestSignature> {
  const timestamp = String(options.nowMs ?? Date.now());
  const nonce = options.nonce ?? newNonce();
  if (!NONCE_PATTERN.test(nonce)) {
    throw new RangeError("signRequest: nonce must be 32 lowercase hex characters");
  }
  const signature = hexEncode(await hmacSign(secret, signingString(timestamp, nonce, body)));
  return { timestamp, nonce, signature };
}

/** The three headers a signed request carries. */
export function signatureHeaders(signature: RequestSignature): Record<string, string> {
  return {
    [RELAY_TIMESTAMP_HEADER]: signature.timestamp,
    [RELAY_NONCE_HEADER]: signature.nonce,
    [RELAY_SIGNATURE_HEADER]: signature.signature,
  };
}

/** Reads the signature parts from headers (`Headers` or a plain lowercase map). */
export function readSignatureHeaders(headers: {
  get(name: string): string | null;
}): RequestSignature | null {
  const timestamp = headers.get(RELAY_TIMESTAMP_HEADER);
  const nonce = headers.get(RELAY_NONCE_HEADER);
  const signature = headers.get(RELAY_SIGNATURE_HEADER);
  if (!timestamp || !nonce || !signature) return null;
  return { timestamp, nonce, signature };
}

/**
 * Remembers nonces to reject replays inside the skew window. The port is
 * async-capable so a store shared across instances can implement it: the API
 * runs as many serverless instances, so a per-process map cannot detect a
 * replay that lands on another instance (use a shared store there, for
 * example an insert-on-conflict-do-nothing table with a TTL prune, or Redis
 * `SET NX PX`).
 */
export interface NonceStore {
  /** Resolves `true` when `nonce` is new (and records it), `false` on replay. */
  claim(nonce: string, nowMs: number): boolean | Promise<boolean>;
}

/** In-process `NonceStore` (relay, tests). Entries expire after `ttlMs`; size is capped. */
export function createNonceCache(
  ttlMs = REQUEST_MAX_SKEW_MS * 2,
  maxEntries = 10_000,
): NonceStore & { claim(nonce: string, nowMs: number): boolean } {
  const seen = new Map<string, number>();
  return {
    claim(nonce, nowMs) {
      // Entries are inserted in expiry order, so the oldest are at the front. Walk the iterator
      // by hand: `for...of` over a Map needs a newer compile target than some consumers use.
      const entries = seen.entries();
      for (let next = entries.next(); !next.done; next = entries.next()) {
        const [key, expiresAt] = next.value;
        if (expiresAt > nowMs) break;
        seen.delete(key);
      }
      if (seen.has(nonce)) return false;
      if (seen.size >= maxEntries) {
        const oldest = seen.keys().next().value;
        if (oldest !== undefined) seen.delete(oldest);
      }
      seen.set(nonce, nowMs + ttlMs);
      return true;
    },
  };
}

export type RequestVerifyFailure =
  | "missing_signature"
  | "bad_timestamp"
  | "bad_nonce"
  | "skew"
  | "bad_signature"
  | "replay";

export type RequestVerifyResult = { ok: true } | { ok: false; reason: RequestVerifyFailure };

export interface VerifyRequestOptions {
  nowMs?: number;
  maxSkewMs?: number;
  /** When given, a reused nonce is rejected. The nonce is only recorded after the signature checks out. */
  nonces?: NonceStore;
}

export async function verifyRequest(
  secret: string,
  signature: RequestSignature | null,
  body: string,
  options: VerifyRequestOptions = {},
): Promise<RequestVerifyResult> {
  if (!signature) return { ok: false, reason: "missing_signature" };
  const nowMs = options.nowMs ?? Date.now();
  const maxSkewMs = options.maxSkewMs ?? REQUEST_MAX_SKEW_MS;
  if (!/^\d{1,16}$/.test(signature.timestamp)) return { ok: false, reason: "bad_timestamp" };
  if (!NONCE_PATTERN.test(signature.nonce)) return { ok: false, reason: "bad_nonce" };
  if (Math.abs(nowMs - Number(signature.timestamp)) > maxSkewMs) {
    return { ok: false, reason: "skew" };
  }
  const provided = hexDecode(signature.signature);
  if (!provided) return { ok: false, reason: "bad_signature" };
  const valid = await hmacVerify(
    secret,
    signingString(signature.timestamp, signature.nonce, body),
    provided,
  );
  if (!valid) return { ok: false, reason: "bad_signature" };
  if (options.nonces && !(await options.nonces.claim(signature.nonce, nowMs))) {
    return { ok: false, reason: "replay" };
  }
  return { ok: true };
}
